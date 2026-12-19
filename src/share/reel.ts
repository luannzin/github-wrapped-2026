import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Year } from "@/lib/year";
import { perform, type Sound } from "@/story/sound";
import { createStage, type Shot, type Stage } from "@/story/stage";
import type { Plate } from "./film";
import type { News, Order } from "./film.worker";
import type { Finish } from "./finish";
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

type Made = { file: File; url: string };
export type Picture = Made & { id: string; finish: Finish };
export type Reel = {
  /** Of each screen, the last one made: it can still be in another finish. */
  pictures: Picture[];
  film: Made | null;
  /** How much of the film there is, from 0 to 1. Null where there won't be one. */
  progress: number | null;
  /** Makes it all again in this finish, with the poster they see first. */
  wear?: (finish: Finish, front: string) => void;
  /** A poster apart, for the light to fall on it here. Only of one in `pictures`. */
  peel?: (id: string) => Promise<ImageBitmap[]>;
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
  const { days } = year;
  const { handle } = screens[0].card;
  const placeOf = (id: string) => screens.findIndex((one) => one.id === id);

  // ---- what there is already, in every finish they tried

  let finish: Finish = "matte";
  // ponytail: all of it is kept, some 45 MB for each finish. If a phone can't,
  // let go of the films they aren't looking at
  const pictures: Picture[] = [];
  const films = new Map<Finish, Made>();
  const keep = (blob: Blob, name: string): Made => {
    const file = new File([blob], name, { type: blob.type });
    return { file, url: URL.createObjectURL(file) };
  };
  const inFinish = () => pictures.filter((one) => one.finish === finish);
  const hang = (at: number, blob: Blob, finish: Finish) => {
    const { id } = screens[at];
    const name = `${handle}-2026-${String(at).padStart(2, "0")}-${id}.png`;
    pictures.push({ id, finish, ...keep(blob, name) });
    show();
  };
  /** The story in order, each in the finish they want if it is there. */
  const show = () =>
    change({
      pictures: screens.flatMap(({ id }) => {
        const all = pictures.filter((one) => one.id === id);
        const best = all.find((one) => one.finish === finish) ?? all.at(-1);
        return best ?? [];
      }),
      film: films.get(finish) ?? null,
      progress:
        reel.progress === null
          ? null
          : films.has(finish)
            ? 1
            : (inFinish().length / (screens.length - 1)) * PLATES,
    });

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
    for (const { url } of [...pictures, ...films.values()])
      URL.revokeObjectURL(url);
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
      ink: card.ink,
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
      if (!at) return;
      hang(at, await picture(screens[at].card, stage as Stage), "matte");
    });

  let begun = false;
  const alone = (error: unknown) => {
    if (gone) return;
    console.error(error);
    worker.terminate();
    change({ progress: null, wear: undefined, peel: undefined });
    if (begun) return;
    begun = true;
    draw().catch(console.error);
  };
  const asked: ((parts: ImageBitmap[]) => void)[] = [];
  worker.onerror = alone;
  worker.onmessage = ({ data }: MessageEvent<News>) => {
    if ("films" in data) {
      begun = true;
      change({
        ...(!data.films && { progress: null }),
        wear(wanted, front) {
          finish = wanted;
          order({ finish, front: placeOf(front) });
          show();
        },
        peel: (id) =>
          new Promise((done) => {
            asked.push(done);
            order({ peel: placeOf(id) });
          }),
      });
      send(data.films).catch(alone);
    } else if ("still" in data) hang(data.at, data.still, data.finish);
    else if ("parts" in data) asked.shift()?.(data.parts);
    else if ("progress" in data) {
      if (data.finish === finish)
        change({ progress: PLATES + data.progress * (1 - PLATES) });
    } else if ("film" in data) {
      films.set(data.finish, keep(data.film, `${handle}-2026.mp4`));
      show();
    } else alone(data.failed);
  };
  order({ count: days.length });
  return stop;
}
