import {
  AudioSample,
  AudioSampleSource,
  BufferTarget,
  CanvasSource,
  canEncodeAudio,
  canEncodeVideo,
  Mp4OutputFormat,
  Output,
  Quality,
} from "mediabunny";
import { createFilm, type Film, type Plate } from "./film";
import type { Finish } from "./finish";
import { HEIGHT, WIDTH } from "./picture";
import { FPS } from "./tune";

// Where the pictures and the film are made, away from the page: whoever is
// playing with the last screen doesn't feel it. Posters come in one by one, and
// then the music. What goes out is in the finish they want now: the pictures,
// the one they are looking at first, and after them the film.

type Music = { music: Float32Array<ArrayBuffer>[]; rate: number };
export type Order =
  | { count: number }
  | { plate: Plate }
  | Music
  /** What to make it all of, and the poster that is in front of them. */
  | { finish: Finish; front: number }
  | { peel: number };
export type News =
  /** It can draw here, and this says if it can also make a film. */
  | { films: boolean }
  | { still: Blob; at: number; finish: Finish }
  | { progress: number; finish: Finish }
  | { film: Blob; finish: Finish }
  /** A poster apart, for the light of the page to fall on it. */
  | { parts: ImageBitmap[] }
  | { failed: string };

const PICTURE = new Quality({ bitrate: 7_000_000 });
const MUSIC = new Quality({ bitrate: 192_000 });

const tell = (news: News, with_: Transferable[] = []) =>
  self.postMessage(news, { transfer: with_ });

const page = new OffscreenCanvas(WIDTH, HEIGHT);
let film: Film;
let music: Music | undefined;
let finish: Finish = "matte";
let front = 0;
let hung = 0; // posters that are here. The first one only opens the film.
const made = new Set<string>(); // pictures and films, by their finish

/** The film in a finish, or nothing if they go for another one meanwhile. */
async function roll(
  { music, rate }: Music,
  wanted: Finish,
): Promise<Blob | null> {
  if (
    !(await canEncodeAudio("aac", {
      numberOfChannels: 2,
      sampleRate: rate,
      quality: MUSIC,
    }))
  ) {
    const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
    registerAacEncoder();
  }
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const video = new CanvasSource(page, { codec: "avc", quality: PICTURE });
  const audio = new AudioSampleSource({ codec: "aac", quality: MUSIC });
  output.addVideoTrack(video, { frameRate: FPS });
  output.addAudioTrack(audio);
  await output.start();
  await film.warm();

  const frames = film.frames();
  const began = performance.now();
  for (let frame = 0; frame < frames; frame++) {
    if (finish !== wanted) {
      await output.cancel();
      return null;
    }
    if (frame % FPS === 0) {
      const second = frame / FPS;
      const heard = music.map((side) =>
        side.subarray(second * rate, (second + 1) * rate),
      );
      const data = new Float32Array(heard.flatMap((side) => [...side]));
      const sample = new AudioSample({
        data,
        format: "f32-planar",
        numberOfChannels: 2,
        sampleRate: rate,
        timestamp: second,
      });
      await audio.add(sample);
      sample.close();
    }
    // a slow phone blurs with fewer takes
    const slow = performance.now() - began > frame * 45;
    film.draw(frame, slow ? 4 : 9, wanted);
    await video.add(frame / FPS, 1 / FPS);
    if (frame % 10 === 0) tell({ progress: frame / frames, finish: wanted });
  }
  await output.finalize();
  return new Blob([target.buffer as ArrayBuffer], { type: "video/mp4" });
}

/** Makes what they miss the most now. False when there is nothing left. */
async function make(): Promise<boolean> {
  const wanted = finish;
  const [at] = Array.from({ length: hung }, (_, i) => i)
    .filter((i) => i && !made.has(wanted + i))
    .sort((a, b) => Math.abs(a - front) - Math.abs(b - front));
  if (at) {
    made.add(wanted + at);
    film.still(at, wanted);
    const still = await page.convertToBlob({ type: "image/png" });
    tell({ still, at, finish: wanted });
    return true;
  }
  if (!music || made.has(wanted)) return false;
  try {
    const whole = await roll(music, wanted);
    if (whole) {
      made.add(wanted);
      tell({ film: whole, finish: wanted });
    }
  } catch (error) {
    music = undefined; // the pictures go on without it
    tell({ failed: String(error) });
  }
  return true;
}

let busy = false;
async function take(order: Order) {
  if ("count" in order) {
    film = createFilm(page, order.count);
    await film.warm();
    const films = await canEncodeVideo("avc", {
      width: WIDTH,
      height: HEIGHT,
      frameRate: FPS,
      quality: PICTURE,
    });
    return tell({ films });
  }
  // Each of these is done at once, between two frames of the film
  if ("peel" in order) {
    const parts = film.peel(order.peel);
    return tell({ parts }, parts);
  }
  if ("plate" in order) hung = film.add(order.plate);
  else if ("music" in order) music = order;
  else ({ finish, front } = order);

  if (busy || !hung) return;
  busy = true;
  while (await make());
  busy = false;
}
self.onmessage = ({ data }: MessageEvent<Order>) => {
  take(data).catch((error) => tell({ failed: String(error) }));
};
