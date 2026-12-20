import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import type { Year } from "@/lib/year";
import { perform, type Sound } from "@/story/sound";
import { createStage, type Stage } from "@/story/stage";
import type { Plate } from "./film";
import type { News, Order } from "./film.worker";
import type { Finish } from "./finish";
import { oops } from "./oops";
import { type Card, free, layers, picture, typeset } from "./picture";
import { FPS, framesOf, tuneOf } from "./tune";

// Every picture of the story and the film of all of them, made while the person
// looks at something else. Nobody visits every screen, so the whole story is
// played again on a stage of its own, out of sight and with everything in its
// place at once, and each poster goes to a worker in layers.

/** A screen as the film needs it: what it says and how the squares get there. */
export type Screen = {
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
  /** The film was on its way and didn't come. */
  lost?: boolean;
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
  const placeOf = (id: string) =>
    screens.findIndex(({ card }) => card.id === id);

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
    const { id } = screens[at].card;
    const name = `${handle}-2026-${String(at).padStart(2, "0")}-${id}.png`;
    pictures.push({ id, finish, ...keep(blob, name) });
    show();
  };
  /** The story in order, each in the finish they want if it is there. */
  const show = () =>
    change({
      pictures: screens.flatMap(({ card }) => {
        const all = pictures.filter((one) => one.id === card.id);
        const best = all.find((one) => one.finish === finish) ?? all.at(-1);
        return best ?? [];
      }),
      film: films.get(finish) ?? null,
      // a film that came after all is there, whatever was said before
      progress: films.has(finish)
        ? 1
        : reel.progress === null
          ? null
          : (inFinish().length / (screens.length - 1)) * PLATES,
      lost: reel.lost && !films.has(finish),
    });

  const worker = new Worker(new URL("./film.worker.ts", import.meta.url), {
    type: "module",
  });
  // A worker that goes quiet tells nobody why. A phone put away says nothing
  // either, so the clock starts again when the page is back in sight.
  let news = performance.now();
  const awake = () => {
    news = performance.now();
  };
  document.addEventListener("visibilitychange", awake);
  const order = (some: Order, with_: Transferable[] = []) => {
    awake();
    worker.postMessage(some, with_);
  };

  let gone = false;
  let stage: Stage | undefined;
  let room: { box: HTMLElement; root: Root } | undefined;
  let playing: Promise<void> = Promise.resolve(); // one stage at a time
  const clear = () => {
    stage?.destroy();
    stage = undefined;
    const was = room;
    room = undefined;
    // not while React is drawing, if that is who is stopping this
    queueMicrotask(() => {
      was?.root.unmount();
      was?.box.remove();
    });
  };
  const stop = () => {
    gone = true;
    clearInterval(watch);
    document.removeEventListener("visibilitychange", awake);
    worker.terminate();
    clear();
    for (const { url } of [...pictures, ...films.values()])
      URL.revokeObjectURL(url);
  };

  /** Plays the screens one by one, with a breath for the page between them. */
  async function play(blind: boolean, take: (at: number) => Promise<void>) {
    // the page of a screen has boxes for the squares, and they need a size
    const box = document.createElement("div");
    box.className = "invisible fixed top-0 left-0 h-160 w-90";
    box.inert = true;
    const canvas = box.appendChild(document.createElement("canvas"));
    canvas.className = "absolute inset-0 size-full";
    const slot = box.appendChild(document.createElement("div"));
    slot.className = "[container-type:size] absolute inset-0 flex";
    document.body.append(box);
    const root = createRoot(slot);
    room = { box, root };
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
      await typeset(card);
      await breath();
      if (gone) return;
      await take(at);
      if (gone) return;
    }
    clear();
  }

  /** The poster in its layers, as the worker wants it. */
  async function sendPlate({ card }: Screen, stage: Stage) {
    const { ground, poses, over, stickers = [] } = layers(card, stage);
    const shot = stage.shot(poses);
    const pages = [ground, ...over, ...stickers.map(({ page }) => page)];
    const drawn = await Promise.all(
      pages.map((page) => createImageBitmap(page)),
    );
    free(pages);
    const [paper, words, ...more] = drawn;
    const { ground: on, ink } = card;
    const marks = over[1] && more.shift();
    const plate: Plate = {
      ...{ ground: on, ink, paper, words, marks, shot },
      stickers:
        stickers[0] &&
        stickers.map(({ spot, turn }, i) => ({ page: more[i], spot, turn })),
    };
    order({ plate }, drawn);
  }

  async function send(films: boolean) {
    const { length } = screens;
    const stickers = screens[length - 1].card.sheet?.badges.length ?? 0;
    const tune = tuneOf(days, length, stickers);
    const music = films && perform(tune, framesOf(length) / FPS);
    playing = play(true, (at) => sendPlate(screens[at], stage as Stage));
    await playing;
    awake(); // the music has its own time from here, if it isn't there yet
    const heard = await music;
    if (gone || !heard) return;
    // a little under the most there is, which an AAC encoder goes over
    const sides = [0, 1].map((side) =>
      heard.getChannelData(side).map((level) => level * 0.85),
    );
    order(
      { music: sides, rate: heard.sampleRate },
      sides.map(({ buffer }) => buffer),
    );
  }

  const made = (at: number) =>
    pictures.some(({ id }) => id === screens[at].card.id);
  /** Where a worker can't draw there are only pictures, made on this side:
   *  the ones it didn't get to. */
  const draw = () =>
    playing.then(() =>
      play(false, async (at) => {
        if (!at || made(at)) return;
        hang(at, await picture(screens[at].card, stage as Stage), "matte");
      }),
    );

  let begun = false;
  const alone = (error: unknown) => {
    if (gone) return;
    oops("film", error);
    change({ progress: null, lost: true });
    // only the film is lost, if the pictures are all there
    if (begun && screens.every((_, at) => !at || made(at))) return;
    begun = true;
    worker.terminate();
    change({ wear: undefined }); // nobody is left to make the finishes
    draw().catch((error) => oops("pictures", error));
  };
  const asked: ((parts: ImageBitmap[]) => void)[] = [];
  worker.onerror = alone;
  // Quiet for this long, it isn't coming: where it stopped goes in the logs, and
  // they get the pictures without the film rather than a bar that never moves.
  const watch = setInterval(() => {
    const quiet = performance.now() - news;
    if (gone || document.hidden || reel.progress === null) return;
    // before it begins it is still coming down the network, on a cold phone
    if (films.has(finish) || quiet < (begun ? 45_000 : 60_000)) return;
    const at = Math.round(reel.progress * 100);
    alone(
      new Error(
        `the film's worker was quiet for ${Math.round(quiet / 1000)} s at ${at}%${begun ? "" : ", before it began"}`,
      ),
    );
  }, 5000);
  worker.onmessage = ({ data }: MessageEvent<News>) => {
    awake();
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
