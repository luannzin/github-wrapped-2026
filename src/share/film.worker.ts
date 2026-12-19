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
import { HEIGHT, WIDTH } from "./picture";
import { FPS } from "./tune";

// Where the film is made, away from the page: whoever is playing with the last
// screen doesn't feel it. Posters come in one by one and their pictures go out,
// and then the music, for the film.

export type Order =
  | { count: number }
  | { plate: Plate }
  | { music: Float32Array<ArrayBuffer>[]; rate: number };
export type News =
  /** It can draw here, and this says if it can also make a film. */
  | { films: boolean }
  | { still: Blob }
  | { progress: number }
  | { film: Blob }
  | { failed: string };

const PICTURE = new Quality({ bitrate: 7_000_000 });
const MUSIC = new Quality({ bitrate: 192_000 });

const tell = (news: News) => self.postMessage(news);

const page = new OffscreenCanvas(WIDTH, HEIGHT);

async function roll(
  film: Film,
  music: Float32Array<ArrayBuffer>[],
  rate: number,
) {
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
    film.draw(frame, slow ? 4 : 9);
    await video.add(frame / FPS, 1 / FPS);
    if (frame % 10 === 0) tell({ progress: frame / frames });
  }
  await output.finalize();
  tell({
    film: new Blob([target.buffer as ArrayBuffer], { type: "video/mp4" }),
  });
}

let film: Film;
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
    tell({ films });
  } else if ("plate" in order) tell({ still: await film.add(order.plate) });
  else await roll(film, order.music, order.rate);
}

let line = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<Order>) => {
  line = line.then(() => take(data));
  line.catch((error) => tell({ failed: String(error) }));
};
