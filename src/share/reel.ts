import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Year } from "@/lib/year";
import { perform, type Sound } from "@/story/sound";
import { createStage, type Shot, type Stage } from "@/story/stage";
import type { Plate } from "./film";
import type { News, Order } from "./film.worker";
import { type Card, layers, picture, typeset } from "./picture";
import { FPS, framesOf, tuneOf } from "./tune";

// Every picture of the story and the film of all of them, made while the person
// looks at something else. Nobody visits every screen, so the whole story is
// played again on a stage of its own, out of sight and with everything in its
// place at once, and each poster goes to a worker in layers.

/** A screen as the film needs it: what it says and how the squares get there. */
export type Screen = {
  id: string;
  card: Card;
  page?: () => ReactNode;
  play: (stage: Stage, lanes: Element[]) => void;
};

export type Picture = { id: string; file: File; url: string };
export type Reel = {
  pictures: Picture[];
  film: { file: File; url: string } | null;
  /** How much of the film there is, from 0 to 1. Null where there won't be one. */
  progress: number | null;
};

const SILENCE = new Proxy({} as Sound, { get: () => () => {} });
const PLATES = 0.3; // of the whole work: the posters, and the rest is the film
/** Lets the page draw a frame or two. */
const breath = () => new Promise((go) => setTimeout(go, 30));

/** Makes it all and tells how it goes. The first screen opens the film and isn't
 *  a picture: only the film has it fill. Gives back how to stop. */
export function makeReel(
  year: Year,
  screens: Screen[],
  tell: (reel: Reel) => void,
): () => void {
  let reel: Reel = { pictures: [], film: null, progress: 0 };
  const change = (some: Partial<Reel>) => {
    reel = { ...reel, ...some };
    tell(reel);
  };
  const keep = (blob: Blob, name: string) => {
    const file = new File([blob], name, { type: blob.type });
    return { file, url: URL.createObjectURL(file) };
  };
  const { days } = year;
  const { handle } = screens[0].card;
  const hang = (at: number, blob: Blob) => {
    const { id } = screens[at];
    const name = `${handle}-2026-${String(at).padStart(2, "0")}-${id}.png`;
    change({ pictures: [...reel.pictures, { id, ...keep(blob, name) }] });
  };

  // the page of a screen has boxes for the squares, and they need a size
  const room = document.createElement("div");
  room.className = "invisible fixed top-0 left-0 h-160 w-90";
  room.inert = true;
  const canvas = room.appendChild(document.createElement("canvas"));
  canvas.className = "absolute inset-0 size-full";
  const slot = room.appendChild(document.createElement("div"));
  slot.className = "[container-type:size] absolute inset-0 flex";
  document.body.append(room);
  const root = createRoot(slot);

  const worker = new Worker(new URL("./film.worker.ts", import.meta.url), {
    type: "module",
  });
  const order = (some: Order, with_: Transferable[] = []) =>
    worker.postMessage(some, with_);

  let gone = false;
  let stage: Stage | undefined;
  const clear = () => {
    stage?.destroy();
    stage = undefined;
    // not while React is drawing, if that is who is stopping this
    queueMicrotask(() => {
      root.unmount();
      room.remove();
    });
  };
  const stop = () => {
    gone = true;
    worker.terminate();
    clear();
    for (const { url } of reel.pictures) URL.revokeObjectURL(url);
    if (reel.film) URL.revokeObjectURL(reel.film.url);
  };

  /** Plays the screens one by one, with a breath for the page between them. */
  async function play(blind: boolean, take: (at: number) => Promise<void>) {
    const hidden = createStage(canvas, {
      count: days.length,
      calm: true,
      sound: SILENCE,
      blind,
    });
    stage = hidden;
    // the confetti of the last screen is for the one that is seen
    const quiet: Stage = {
      ...hidden,
      finale: (lane, print, cells) =>
        hidden.finale(lane, print, cells, () => {}),
    };
    hidden.empty(slot);
    hidden.fill(year, () => {});
    for (const [at, { page, play, card }] of screens.entries()) {
      await breath();
      if (gone) return;
      flushSync(() => root.render(page?.()));
      play(quiet, [...slot.querySelectorAll("[data-lane]")]);
      await hidden.rest();
      await typeset(card);
      await breath();
      if (gone) return;
      await take(at);
      if (gone) return;
    }
    clear();
  }

  /** The poster in its layers, as the worker wants it. */
  async function plateOf(at: number): Promise<Plate> {
    const { card } = screens[at];
    const { count, levels, shot } = stage as Stage;
    const shots: Shot[] = [];
    const drawn = layers(card, {
      count,
      levels,
      picture: (_, ...where) => {
        shots.push(shot.apply(stage, where));
      },
    });
    const [words, marks, under] = await Promise.all(
      [drawn.words, drawn.squares, drawn.under].map(
        (layer) => layer && createImageBitmap(layer),
      ),
    );
    return {
      ground: card.ground,
      words: words as ImageBitmap,
      marks: marks as ImageBitmap,
      under,
      shots,
      last: at === screens.length - 1,
    };
  }

  async function send(films: boolean) {
    const seconds = framesOf(screens.length) / FPS;
    const music = films && perform(tuneOf(days, screens.length), seconds);
    await play(true, async (at) => {
      const plate = await plateOf(at);
      const { words, marks, under } = plate;
      order({ plate }, under ? [words, marks, under] : [words, marks]);
    });
    const tune = await music;
    if (gone || !tune) return;
    // a little under the most there is, which an AAC encoder goes over
    const sides = [0, 1].map((side) =>
      tune.getChannelData(side).map((heard) => heard * 0.85),
    );
    order(
      { music: sides, rate: tune.sampleRate },
      sides.map(({ buffer }) => buffer),
    );
  }

  /** Where a worker can't draw there are only pictures, made on this side. */
  const draw = () =>
    play(false, async (at) => {
      if (at) hang(at, await picture(screens[at].card, stage as Stage));
    });

  let begun = false;
  let films = false;
  let at = 0;
  const alone = (error: unknown) => {
    if (gone) return;
    console.error(error);
    worker.terminate();
    change({ progress: null });
    if (begun) return;
    begun = true;
    draw().catch(console.error);
  };
  worker.onerror = alone;
  worker.onmessage = ({ data }: MessageEvent<News>) => {
    if ("films" in data) {
      begun = true;
      films = data.films;
      if (!films) change({ progress: null });
      send(films).catch(alone);
    } else if ("still" in data) {
      if (at) hang(at, data.still);
      at++;
      if (films) change({ progress: (at / screens.length) * PLATES });
    } else if ("progress" in data)
      change({ progress: PLATES + data.progress * (1 - PLATES) });
    else if ("film" in data) {
      worker.terminate();
      change({ progress: 1, film: keep(data.film, `${handle}-2026.mp4`) });
    } else alone(data.failed);
  };
  order({ count: days.length });
  return stop;
}
