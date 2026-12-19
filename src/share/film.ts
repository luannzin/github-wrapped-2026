import * as THREE from "three";
import { columnOf } from "@/story/shapes";
import type { Crowd, Shot } from "@/story/stage";
import { BACK, createStudio, FRONT, unitOf } from "@/story/studio";
import { MOST } from "@/story/worlds";
import {
  createCoat,
  flat,
  lightOf,
  matter,
  over,
  raw,
  SCREEN,
  WRITTEN,
} from "./coat";
import { BEST, type Finish } from "./finish";
import { HEIGHT, type Spot, WIDTH } from "./picture";
import { BAR, BEAT, FILL, framesOf, stampsOf, weekAt } from "./tune";

// The film of the year: every poster of it, and the same little squares going
// from what they are in one to what they are in the next. Each poster has a bar
// of the music and lands on its first beat. It knows nothing about what a poster
// says or where: it finds the lines by looking at the picture.

/** A poster in the layers the film moves apart from each other. */
export type Plate = {
  ground: string;
  ink: string;
  /** The ground, with what is printed on it. */
  paper: ImageBitmap;
  words: ImageBitmap;
  /** Written on the squares, if anything is. */
  marks?: ImageBitmap;
  /** Where the squares are. */
  shot: Shot;
  /** Of the card that sums the year up, and everything before it opens as it. */
  stickers?: { page: ImageBitmap; spot: Spot; turn: number }[];
};

const UNIT = unitOf(WIDTH, HEIGHT);
const WIDE = WIDTH / UNIT;
const HIGH = HEIGHT / UNIT;
/** A square this wide is the one thing on its poster, in stage units. */
const BOULDER = 4;
/** Frames before the beat a poster lands on that the last one starts to go. */
const LEAD = 18;
const CELL = 60; // pixels of a square of the ground

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
/** How far along from one frame to another, from 0 to 1. */
const along = (now: number, from: number, to: number) =>
  clamp((now - from) / (to - from), 0, 1);
const arch = (u: number) => Math.sin(Math.PI * u);
/** What something does after it hits: out, back and out again, less each time. */
const ring = (since: number, fade = 0.26, speed = 0.75) =>
  since > 0 ? Math.exp(-since * fade) * Math.sin(since * speed) : 0;
/** Who opens the film can't stand still: on the first two beats it hops this
 *  high, in stage units, and then it blinks. */
const hop = (now: number) =>
  now > 0 && now < BEAT * 2 ? arch((now % BEAT) / BEAT) ** 0.8 * 0.5 : 0;
const shut = (now: number) => now > BEAT * 2 + 3 && now < BEAT * 2 + 8;
/** Always the same luck for the same square. */
const dice = (i: number, throwing = 0) => {
  const wild = Math.sin(i * 127.1 + throwing * 311.7 + 1) * 43758.5453;
  return wild - Math.floor(wild);
};

// ---- the ground: the next one arrives in little squares, from a point

const FLOOD = /* glsl */ `
  uniform vec4 uFlood; // from where, and how near and how far the page is
  uniform float uDone;
  float own(vec2 cell) {
    return fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  }
  /** How much of its square the next ground has filled, and if it is here. */
  vec2 flood() {
    vec2 at = vec2(gl_FragCoord.x, ${HEIGHT}.0 - gl_FragCoord.y);
    vec2 cell = floor(at / ${CELL}.0);
    vec2 off = abs(at - (cell + 0.5) * ${CELL}.0);
    float away = distance((cell + 0.5) * ${CELL}.0, uFlood.xy);
    float far = (away - uFlood.z) / (uFlood.w - uFlood.z) + own(cell) * 0.14;
    float grown = clamp((uDone * 1.44 - far) / 0.3, 0.0, 1.0);
    float edge = grown * ${CELL / 2 + 1}.0;
    return vec2(grown, smoothstep(edge + 0.5, edge - 0.5, max(off.x, off.y)));
  }
`;

const GROUND = /* glsl */ `
  uniform vec3 uOld;
  uniform vec3 uNew;
  uniform vec3 uCrest;
  ${FLOOD}
  void main() {
    vec2 here = flood();
    vec3 next = mix(uCrest, uNew, smoothstep(0.55, 1.0, here.x));
    gl_FragColor = vec4(mix(uOld, next, here.y), 1.0);
  }
`;

/** A piece of a poster is only seen over its own ground, so what the last one
 *  said is eaten by the next one's, and what doesn't change changes colour. */
const PIECE = /* glsl */ `
  uniform sampler2D uPage;
  uniform float uSeen;
  uniform float uSheen;
  uniform bool uNext;
  uniform bool uWritten; // or printed, as the paper and the stickers are
  uniform vec3 uOn; // what its poster is written on, and in
  uniform vec3 uIn;
  varying vec2 vUv;
  ${FLOOD}
  ${WRITTEN}
  void main() {
    vec2 at = vec2(gl_FragCoord.x, ${HEIGHT}.0 - gl_FragCoord.y) / ${WIDTH}.0;
    vec4 under = texture2D(uSquares, gl_FragCoord.xy / vec2(${WIDTH}.0, ${HEIGHT}.0));
    vec4 ink = texture2D(uPage, vUv);
    if (uWritten) ink = written(ink, under, uOn, uIn, at);
    float band = dot(vUv - vec2(0.5), vec2(0.8, 0.6)) - uSheen;
    ink.rgb += ink.rgb * exp(-band * band * 60.0) * 0.4;
    vec2 here = flood();
    // the crest of the wave is seen before what is printed on it
    float next = here.y * (uWritten ? 1.0 : smoothstep(0.55, 1.0, here.x));
    gl_FragColor = ink * uSeen * (uNext ? next : 1.0 - here.y);
  }
`;

const TAKE = /* glsl */ `
  uniform sampler2D uPage;
  uniform float uPart;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(uPage, vUv) * uPart;
  }
`;

type Piece = Spot & {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  z: number;
  /** How crooked it is, in radians. */
  turn: number;
  /** When it lands, from the beat of its poster. */
  at: number;
  how: "page" | "card" | "slam" | "rise" | "pop" | "stick";
  /** The same in the next poster, or in the last. */
  stays: boolean;
  stayed: boolean;
  /** What it looks like from far away. */
  shape: Uint8ClampedArray;
};

/** The same thing in the same place. Not to the pixel: a light letter comes out
 *  a hair thinner than a dark one. */
const alike = (a: Piece, b: Piece) =>
  (["x", "y", "w", "h"] as const).every(
    (side) => Math.abs(a[side] - b[side]) <= GRAIN * 2,
  ) &&
  a.shape.reduce((sum, alpha, i) => sum + Math.abs(alpha - b.shape[i]), 0) <
    a.shape.length * 16;

const GRAIN = 6; // pixels: how closely a layer is looked at
const BIG = 76; // pixels: the height of a line that is shouted

/** A canvas to read from. */
function blank(w: number, h: number) {
  const page = new OffscreenCanvas(w, h);
  return [page, page.getContext("2d", { willReadFrequently: true })] as [
    OffscreenCanvas,
    OffscreenCanvasRenderingContext2D,
  ];
}

/** A layer brought from the GPU once, and not for every piece cut out of it. */
function held(layer: ImageBitmap) {
  const [page, pen] = blank(WIDTH, HEIGHT);
  pen.drawImage(layer, 0, 0);
  layer.close();
  return page;
}

/** Where there is something on a picture, from top to bottom: each line, or each
 *  thing. What is at most this near is one, in grains. */
function partsOf(page: OffscreenCanvas, aside: number, under: number): Spot[] {
  const [w, h] = [WIDTH / GRAIN, HEIGHT / GRAIN];
  const [, pen] = blank(w, h);
  pen.drawImage(page, 0, 0, w, h);
  const { data } = pen.getImageData(0, 0, w, h);
  const inked = (x: number, y: number) => data[(y * w + x) * 4 + 3] > 6;
  const found: { l: number; r: number; t: number; b: number }[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!inked(x, y)) continue;
      const on = found.filter(
        ({ l, r, b }) => y - b <= under && x >= l - aside && x <= r + aside,
      );
      const [one = { l: x, r: x, t: y, b: y }, ...rest] = on;
      if (!on.length) found.push(one);
      for (const other of [...rest, { l: x, r: x, t: y, b: y }]) {
        one.l = Math.min(one.l, other.l);
        one.r = Math.max(one.r, other.r);
        one.t = Math.min(one.t, other.t);
        one.b = Math.max(one.b, other.b);
      }
      for (const other of rest) found.splice(found.indexOf(other), 1);
    }
  return found
    .sort((a, b) => a.t - b.t || a.l - b.l)
    .map(({ l, r, t, b }) => {
      // a little air, so nothing is cut
      const [x, y] = [Math.max(0, l - 1) * GRAIN, Math.max(0, t - 1) * GRAIN];
      return {
        x,
        y,
        w: Math.min(WIDTH, (r + 2) * GRAIN) - x,
        h: Math.min(HEIGHT, (b + 2) * GRAIN) - y,
      };
    });
}

// ---- how the squares go from a poster to the next

type Move = {
  /** Who goes first and who lands first, the lowest. */
  leaves: (a: THREE.Vector3, i: number) => number;
  lands: (b: THREE.Vector3, i: number) => number;
  /** Frames between the first and the last, leaving and landing. */
  spread: [leaving: number, landing: number];
  path: (
    at: THREE.Vector3,
    a: THREE.Vector3,
    b: THREE.Vector3,
    u: number,
    i: number,
  ) => void;
  turns: number;
  /** Where the next ground comes from, in pixels. */
  from: [x: number, y: number];
  /** Where the words are thrown, in pixels. */
  exit: [x: number, y: number];
  /** What the camera does on the way, at most: aside, up, back, and a roll. */
  camera: [x: number, y: number, back: number, roll: number];
};

const far = new THREE.Vector3();
const MOVES: Move[] = [
  // blown up, and called back
  {
    leaves: (a) => Math.hypot(a.x, a.y),
    lands: (_, i) => dice(i, 4),
    spread: [4, 6],
    path(at, a, b, u, i) {
      const way = Math.atan2(a.y, a.x) + (dice(i) - 0.5) * 1.6;
      const reach = (4 + 7 * dice(i, 1)) * (1 - (1 - along(u, 0, 0.5)) ** 3);
      far.set(
        a.x + Math.cos(way) * reach * 0.7,
        a.y + Math.sin(way) * reach,
        a.z + reach * (0.6 + dice(i, 2)),
      );
      at.lerpVectors(far, b, along(u, 0.3, 1) ** 2.6);
    },
    turns: 1,
    from: [WIDTH / 2, HEIGHT * 0.6],
    exit: [0, -900],
    camera: [0, 0, 5, 0.05],
  },
  // one after the other, in the order of the year, down the same road
  {
    leaves: (_, i) => i,
    lands: (_, i) => i,
    spread: [10, 14],
    path(at, a, b, u, i) {
      const e = u ** 1.25;
      const v = 1 - e;
      const [p, q, r, s] = [v ** 3, 3 * v * v * e, 3 * v * e * e, e ** 3];
      const aside = (dice(i) - 0.5) * 1.6;
      at.set(
        a.x * p + (8 + aside) * q + (-9 + aside) * r + b.x * s,
        a.y * p + (7 - aside) * q + (3 + aside) * r + b.y * s,
        a.z * p + 9 * q + 11 * r + b.z * s,
      );
    },
    turns: 1,
    from: [WIDTH * 1.1, HEIGHT * 0.1],
    exit: [-1300, 0],
    camera: [3, 1, 0, -0.04],
  },
  // the floor opens, and it rains
  {
    leaves: (a) => a.y,
    lands: (b) => b.y,
    spread: [6, 8],
    path(at, a, b, u, i) {
      const down = along(u, 0, 0.5);
      if (u < 0.5) return at.set(a.x, a.y - down * down * HIGH * 1.25, a.z);
      const left = 1 - along(u, 0.5, 1) ** 1.7;
      at.set(b.x, b.y + left * HIGH * (1 + dice(i) * 0.3), b.z);
    },
    turns: 0,
    from: [WIDTH / 2, -HEIGHT * 2],
    exit: [0, 1500],
    camera: [0, 4, 0, 0],
  },
  // a whole turn around the middle
  {
    leaves: (a) => -Math.hypot(a.x, a.y),
    lands: (b) => Math.hypot(b.x, b.y),
    spread: [5, 6],
    path(at, a, b, u, i) {
      const e = u ** 1.7;
      at.lerpVectors(a, b, e);
      const spin = Math.PI * 2 * e;
      const wide = 1 + arch(u) * 0.35;
      const { x, y } = at;
      at.x = (x * Math.cos(spin) - y * Math.sin(spin)) * wide;
      at.y = (x * Math.sin(spin) + y * Math.cos(spin)) * wide;
      at.z += arch(u) * (3 + dice(i) * 8);
    },
    turns: 1,
    from: [WIDTH / 2, HEIGHT / 2],
    exit: [900, 500],
    camera: [0, 0, 3, 0.16],
  },
  // past the camera, and the next ones come from far away
  {
    leaves: (a) => Math.hypot(a.x, a.y),
    lands: (b) => Math.hypot(b.x, b.y),
    spread: [6, 8],
    path(at, a, b, u, i) {
      const out = along(u, 0, 0.5) ** 2;
      if (u < 0.5)
        return at.set(a.x * (1 + out), a.y * (1 + out), lerp(a.z, 46, out));
      const left = 1 - along(u, 0.5, 1) ** 1.5;
      at.set(
        b.x * (1 + left * 2) + (dice(i) - 0.5) * left * 24,
        b.y * (1 + left * 2) + (dice(i, 1) - 0.5) * left * 40,
        b.z - left * 70,
      );
    },
    turns: 1,
    from: [WIDTH / 2, HEIGHT * 0.45],
    exit: [0, -300],
    camera: [0, 0, -7, 0],
  },
  // a wave that turns them over, from one side to the other
  {
    leaves: (a) => a.x,
    lands: (b) => b.x,
    spread: [9, 10],
    path(at, a, b, u, i) {
      at.lerpVectors(a, b, u * u * (3 - 2 * u) * 0.6 + u ** 3 * 0.4);
      at.z += arch(u) * (7 + dice(i) * 5);
      at.y += arch(u) * (dice(i, 1) - 0.3) * 5;
    },
    turns: 1,
    from: [-HEIGHT * 2, HEIGHT / 2],
    exit: [1300, 0],
    camera: [-4, 0, 1, 0.03],
  },
];

/** The last one: they all become one, which opens as the card, and then each day
 *  jumps to its place on it. */
const GONE = -6; // the frame they are one
const BLAST = 9; // frames of them in the air when it opens
const JUMP = 14; // and when each one goes to its place, from under the floor
const ENDING: Move = {
  leaves: (a) => -Math.hypot(a.x, a.y),
  lands: (_, i) => i,
  spread: [4, 34],
  path() {}, // see `pour`
  turns: 1,
  from: [WIDTH / 2, HEIGHT / 2],
  exit: [0, -700],
  camera: [0, 0, 6, -0.1],
};

function pour(
  at: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3,
  now: number,
  leaves: number,
  lands: number,
  i: number,
) {
  if (now < GONE) {
    const e = along(now, leaves, GONE) ** 2;
    const spin = e * Math.PI * 1.5;
    const [x, y] = [a.x * (1 - e), a.y * (1 - e)];
    at.set(
      x * Math.cos(spin) - y * Math.sin(spin),
      x * Math.sin(spin) + y * Math.cos(spin),
      lerp(a.z, 6, e),
    );
    return lerp(1, 5, e ** 3);
  }
  const u = along(now, lands - JUMP, lands);
  if (!u) {
    const out = along(now, -1, BLAST);
    const way = dice(i) * Math.PI * 2;
    const reach = (1 - (1 - out) ** 2) * HIGH * (0.7 + dice(i, 1) * 0.5);
    at.set(Math.cos(way) * reach * 0.7, Math.sin(way) * reach, 4 + out * 12);
    return now < 0 ? (now < -2 ? 5 : 0) : out < 0.7 ? 3 : 0;
  }
  at.set(
    b.x + (1 - u) * (dice(i) - 0.5) * 7,
    lerp(-HIGH * 0.6, b.y, u ** 0.8) + arch(u) * (2 + dice(i, 1) * 2.5),
    b.z + arch(u) * 6,
  );
  return 1 + arch(u) * 2;
}

type Flight = { move: Move; leaves: Float32Array; lands: Float32Array };

const nobody = (count: number): Crowd => ({
  at: new Float32Array(count * 3),
  turn: new Float32Array(count * 4).map((_, i) => (i % 4 === 3 ? 1 : 0)),
  size: new Float32Array(count * 3),
  color: new Float32Array(count * 3),
});

export function createFilm(canvas: OffscreenCanvas, count: number) {
  // the days, the eyes, the animal and where it lives, one after the other
  const EYES = 14;
  const ANIMAL = 256;
  const [beast, place] = [count + EYES, count + EYES + ANIMAL];
  const most = place + MOST;
  const studio = createStudio(canvas, most);
  const { renderer, scene, camera, squares, floor } = studio;
  renderer.setPixelRatio(1);
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.autoClear = false;
  renderer.setClearColor(0, 0);
  const distance = studio.fit(WIDE, HIGH);

  // ---- the ground has a scene of its own, behind everything

  const uFlood = { value: new THREE.Vector4(0, 0, 0, 1) };
  const uDone = { value: 1 };
  const colors = {
    uOld: { value: raw("#000000") },
    uNew: { value: raw("#000000") },
    uCrest: { value: raw("#000000") },
  };
  const backdrop = flat(matter(GROUND, { uFlood, uDone, ...colors }));

  // ---- what goes fast leaves a trail: many takes of a frame, added up

  const take = new THREE.FramebufferTexture(WIDTH, HEIGHT);
  const trail = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  const uPage = { value: take as THREE.Texture };
  const uPart = { value: 1 };
  const adding = matter(TAKE, { uPage, uPart });
  adding.blending = THREE.CustomBlending;
  adding.blendSrc = adding.blendDst = THREE.OneFactor;
  const sum = flat(adding);
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const pixel = new Uint16Array(4);

  // ---- the material: the ground and the squares apart, and then one over the
  // ---- other with the light on them. The words come last, over all of it.

  // layers of the scene. The stickers are paper, whatever they are stuck on.
  const [SQUARES, PRINTED, WORDS, STUCK] = [0, 1, 2, 3];
  let finish: Finish = "matte";
  const coat = createCoat(renderer);
  const [onPaper, onSquares] = [0, 1].map(
    () => new THREE.FramebufferTexture(WIDTH, HEIGHT),
  );
  coat.own.uPaper.value = onPaper;
  coat.shared.uSquares.value = onSquares;

  /** Everything in front of the camera. */
  function render() {
    coat.wear(finish);
    const pass = (layer: number) => {
      camera.layers.set(layer);
      renderer.render(scene, camera);
    };
    renderer.clear();
    if (finish === "matte") {
      renderer.render(backdrop, SCREEN);
      for (const layer of [PRINTED, SQUARES, WORDS, STUCK]) pass(layer);
      return;
    }
    pass(SQUARES);
    renderer.copyFramebufferToTexture(onSquares);
    renderer.clear();
    renderer.render(backdrop, SCREEN);
    pass(PRINTED);
    renderer.copyFramebufferToTexture(onPaper);
    coat.draw();
    pass(WORDS);
    pass(STUCK);
  }

  /** What the light falls on, as the poster that is there has it, and the one
   *  that is leaving or on its way. */
  function lay(at: number, other: number) {
    const { color, ink, words } = grounds[at];
    coat.own.uGround.value.copy(color);
    coat.own.uBare.value = [color, grounds[other].color];
    coat.own.uInk.value = ink;
    coat.uWords.value = words;
  }

  // ---- the posters, as they arrive

  /** `shade` is the same colour for the light that comes off it, `ink` how light
   *  what is written is, and `words` a small picture of them. */
  type Ground = {
    color: THREE.Color;
    shade: THREE.Color;
    ink: number;
    words: THREE.Texture;
  };
  const grounds: Ground[] = [];
  /** `big` ones have a square that needs round corners. */
  const casts: { crowd: Crowd; floor: number; big: boolean }[] = [];
  const pieces: Piece[][] = [];
  const flights: (Flight | null)[] = [null];

  const LAYERS: Record<Piece["how"], number> = {
    page: PRINTED,
    card: PRINTED,
    slam: WORDS,
    rise: WORDS,
    pop: WORDS,
    stick: STUCK,
  };
  function pieceOf(
    layer: OffscreenCanvas | ImageBitmap,
    part: Spot,
    z: number,
    how: Piece["how"],
    colors: { uOn: THREE.IUniform; uIn: THREE.IUniform },
    turn = 0,
  ): Piece {
    const [cut, ink] = blank(part.w, part.h);
    ink.drawImage(layer, -part.x, -part.y);
    const [, look] = blank(24, 12);
    look.drawImage(cut, 0, 0, 24, 12);
    const { data } = look.getImageData(0, 0, 24, 12);
    const shape = data.filter((_, i) => i % 4 === 3);
    const map = new THREE.CanvasTexture(cut);
    map.premultiplyAlpha = true;
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    const material = over(
      matter(PIECE, {
        uPage: { value: map },
        uSeen: { value: 0 },
        uSheen: { value: 9 },
        uNext: { value: true },
        uWritten: { value: LAYERS[how] === WORDS },
        uFlood,
        uDone,
        ...coat.shared,
        ...colors,
      }),
    );
    material.side = THREE.DoubleSide;
    const geometry = new THREE.PlaneGeometry(part.w, part.h);
    const page = how === "page";
    if (page) {
      // the camera sees past the edge of the paper, where it goes on mirrored
      map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
      const { uv } = geometry.attributes;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, uv.getX(i) * 3 - 1, uv.getY(i) * 3 - 1);
      geometry.scale(3, 3, 1);
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.layers.set(LAYERS[how]);
    mesh.renderOrder = how === "pop" ? 1 : 2;
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    // the paper doesn't go anywhere: the next one floods it
    const still = { stays: page, stayed: page };
    return { ...part, ...still, mesh, z, turn, at: 0, how, shape };
  }

  function castOf({ floor, ...shot }: Shot): (typeof casts)[number] {
    const { days, eyes, animal, world } = shot;
    const crowd = nobody(most);
    const sit = (from: number, some: Crowd | null) => {
      if (!some) return;
      crowd.at.set(some.at, from * 3);
      crowd.turn.set(some.turn, from * 4);
      crowd.size.set(some.size, from * 3);
      crowd.color.set(some.color, from * 3);
    };
    sit(0, days);
    sit(count, eyes);
    sit(beast, animal);
    sit(place, world);
    return { crowd, floor, big: days.size.some((side) => side > BOULDER) };
  }

  const [a, b, at, axis] = Array.from({ length: 4 }, () => new THREE.Vector3());

  function flightTo(to: number, last: boolean): Flight {
    const move = last ? ENDING : MOVES[(to - 1) % MOVES.length];
    const [from, next] = [casts[to - 1].crowd, casts[to].crowd];
    const evenly = (key: (i: number) => number) => {
      const keys = Float32Array.from({ length: count }, (_, i) => key(i));
      const [low, high] = [Math.min(...keys), Math.max(...keys)];
      return keys.map((value) => (value - low) / (high - low || 1));
    };
    const [leaving, landing] = move.spread;
    const leaves = evenly((i) => move.leaves(a.fromArray(from.at, i * 3), i));
    const lands = evenly((i) => move.lands(b.fromArray(next.at, i * 3), i));
    // the biggest one is the beat itself
    const big = next.size.reduce(
      (best, size, i) => (i < count * 3 && size > next.size[best] ? i : best),
      0,
    );
    const only = casts[to].big ? Math.floor(big / 3) : -1;
    return {
      move,
      leaves: leaves.map((share) => share * leaving - LEAD),
      lands: lands.map((share, i) =>
        last
          ? BLAST + JUMP + share * landing
          : i === only
            ? 0
            : share * landing - 3,
      ),
    };
  }

  // ---- a frame

  const [one, two, spun] = Array.from(
    { length: 3 },
    () => new THREE.Quaternion(),
  );
  const matrix = new THREE.Matrix4();
  const size = new THREE.Vector3();
  const tint = new THREE.Color();
  const matrices = squares.instanceMatrix.array as Float32Array;
  const color = squares.instanceColor?.array as Float32Array;
  const last = () => casts.length - 1;

  /** Everything where it is in the film, `to` being the poster that is there or
   *  on its way and `now` the frames since its beat. */
  function pose(to: number, now: number) {
    const next = casts[to];
    const from = casts[to - 1] ?? next;
    const flight = flights[to];
    const ending = to === last();
    const frame = to * BAR + now;
    const week = weekAt(frame, casts.length, columnOf(count - 1) + 1);
    const since = now % BEAT;
    floor.position.y = lerp(from.floor, next.floor, along(now, -9, -8));
    const was = grounds[Math.max(0, to - 1)].shade;
    tint.lerpColors(was, grounds[to].shade, along(now, -LEAD, 0));
    studio.print(tint, next.big || (from.big && now < 0));

    for (let i = 0; i < most; i++) {
      const [p, q] = [i * 3, i * 4];
      a.fromArray(from.crowd.at, p);
      b.fromArray(next.crowd.at, p);
      const [before, after] = [from.crowd.size[p], next.crowd.size[p]];
      let grow = 1; // of what it is
      let blend = 1; // from what it was to what it is
      let [wide, tall] = [1, 1];
      let light = 0;
      spun.identity();

      if (i < count) {
        // ---- a day
        // nobody there: it comes from under the floor, or goes there
        if (!before) a.set((dice(i) - 0.5) * WIDE, -HIGH * 0.62, 0);
        if (!after) b.set((dice(i) - 0.5) * WIDE, -HIGH * 0.62, 0);
        at.copy(b);
        if (flight) {
          const { move, leaves, lands } = flight;
          const u = along(now, leaves[i], lands[i]);
          blend = along(u, 0.25, 0.8);
          if (ending) {
            blend = now < -1 ? 0 : 1;
            grow = pour(at, a, b, now, leaves[i], lands[i], i);
          } else if (u < 1) {
            move.path(at, a, b, u, i);
            // the small ones and the big ones meet halfway: none is lost
            grow = 1 + arch(u) * 0.25;
          }
          const turning = ending ? along(now, lands[i] - JUMP, lands[i]) : u;
          axis.set(dice(i, 5) - 0.5, dice(i, 6) - 0.5, dice(i, 7) - 0.5);
          if (turning < 1 && move.turns)
            spun.setFromAxisAngle(
              axis.normalize(),
              turning * move.turns * Math.PI * 2,
            );
          const hit = ring(now - lands[i]);
          grow *= 1 + hit * 0.3;
          at.z += Math.max(0, hit) * Math.min(1, after) * 0.6;
        } else {
          // whole from the first frame, and the year goes over it week by week
          const on = (columnOf(i) / (columnOf(count - 1) + 1)) * FILL;
          const hit = now - on;
          grow = 1 + ring(hit) * 0.25;
          at.z += Math.max(0, ring(hit)) * 2.5;
          light = hit > 0 ? Math.exp(-hit * 0.3) * 0.6 : 0;
          at.y += hop(now);
        }
      } else if (i < count + EYES) {
        // ---- eyes: shut before anybody leaves, open when all have landed
        const opens = now < -LEAD + 4 ? 0 : 1;
        at.copy(opens ? b : a);
        blend = opens;
        const blinks = now % 41 > 37;
        tall = opens
          ? along(now, 9, 13) * (blinks ? 0.15 : 1)
          : 1 - along(now, -LEAD, -LEAD + 3);
        if (!tall || !(opens ? after : before)) wide = 0;
      } else if (i >= place) {
        // ---- where the animal lives comes up around it, and hops when it does
        at.copy(b);
        const away = a.fromArray(next.crowd.at, beast * 3).distanceTo(b);
        const up = along(now, BAR + away * 1.2, BAR + away * 1.2 + 10) - 1;
        grow = 1 + 2.6 * up ** 3 + 1.6 * up ** 2; // a little too much first
        const hit = now < BAR * 1.5 ? 0 : ring(since - away * 0.6, 0.3, 0.6);
        at.y += Math.max(0, hit) * after;
      } else {
        // ---- the animal comes down on the second bar, and dances
        at.copy(b);
        const ground = next.crowd.at[beast * 3 + 1];
        const fall = 1 - along(now, BAR - 9, BAR) ** 2;
        const beats = (now - BAR) / BEAT;
        const hop = beats > 1 ? arch(beats % 1) ** 0.8 : 0;
        const hit =
          now < BAR ? 0 : ring(beats > 2 ? since : now - BAR, 0.3, 0.6);
        const squash = 1 - hit * 0.3 + hop * 0.05;
        at.y = ground + (at.y - ground) * squash + hop * 0.45 + fall * HIGH; // no higher than the page
        tall = squash;
        grow = now < BAR - 10 ? 0 : 1;
      }

      // ---- a wave goes over them on the third beat, while there is reading
      if (i < count && to > 0 && !ending && after < 2) {
        const hit = ring(now - BEAT * 2 - (b.x / WIDE + 0.5) * 10);
        grow *= 1 + hit * 0.3;
        at.z += Math.max(0, hit) * 2.4;
        light = Math.max(0, hit) * 0.2;
      }

      // ---- the week that is sounding
      if (
        week !== null &&
        i < count &&
        to > 0 &&
        now > 2 &&
        after < 2 &&
        columnOf(i) === week
      ) {
        const hit = Math.exp(-since * 0.2);
        grow *= 1 + hit * 0.35;
        light = Math.max(light, hit * 0.5);
        at.z += hit * after;
      }

      for (const [s, side] of [wide, tall, wide].entries()) {
        const [x, y] = [from.crowd.size[p + s], next.crowd.size[p + s]];
        const full = Math.exp(
          lerp(Math.log(x || y || 1), Math.log(y || x || 1), blend),
        );
        size.setComponent(s, x || y ? full * grow * side : 0);
      }
      one
        .fromArray(from.crowd.turn, q)
        .slerp(two.fromArray(next.crowd.turn, q), blend);
      matrix.compose(at, one.premultiply(spun), size).toArray(matrices, i * 16);
      for (let c = 0; c < 3; c++) {
        const shade = lerp(
          (before ? from : next).crowd.color[p + c],
          (after ? next : from).crowd.color[p + c],
          blend,
        );
        color[p + c] = shade + (1 - shade) * light;
      }
    }
    squares.instanceMatrix.needsUpdate = true;
    if (squares.instanceColor) squares.instanceColor.needsUpdate = true;
  }

  /** What is written, on its way in or out. */
  function say(to: number, now: number) {
    for (const [poster, some] of pieces.entries())
      for (const piece of some) {
        const { mesh, how, stays, stayed } = piece;
        const leaving = poster === to - 1;
        mesh.visible = leaving || poster === to;
        if (!mesh.visible) continue;
        const { uSeen, uNext, uSheen } = mesh.material.uniforms;
        uNext.value = !leaving;
        let [seen, grow, aside, up, lean] = [1, 1, 0, 0, 0];
        const t = now - piece.at;
        mesh.rotation.set(0, 0, 0);
        if (leaving && !stays) {
          const [dx, dy] = flights[to]?.move.exit ?? [0, 0];
          const order = some.indexOf(piece);
          const goes = order * 0.7 - LEAD;
          const e = along(now, goes, goes + 8);
          aside = dx * e * e;
          up = dy * e * e;
          lean = e * e * (order % 2 ? 0.1 : -0.1);
          seen = how === "pop" ? 1 - e * 2 : 1 - e ** 3;
          if (how === "pop") grow = 1 - e * 0.4;
        } else if (!leaving && !stayed) {
          if (how === "slam" || how === "stick") {
            const e = along(t, -6, 0);
            seen = along(t, -6, -3);
            grow = 1 + (1 - e ** 2) * 1.1 - ring(t, 0.35, 0.8) * 0.09;
            lean = (1 - e) * (some.indexOf(piece) % 2 ? 0.12 : -0.12);
          } else if (how === "rise") {
            const e = 1 - (1 - along(t, 0, 9)) ** 3;
            seen = e;
            up = (1 - e) * 46;
          } else if (how === "pop") {
            seen = along(t, 0, 2);
            grow = along(t, 0, 4) + ring(t - 2, 0.35, 0.7) * 0.5;
          } else {
            // the card: all of them were one, and this is what was in it
            const e = along(now, GONE, 0);
            seen = e ? 1 : 0;
            grow = Math.max(0.02, e ** 1.6) + ring(now, 0.3, 0.7) * 0.03;
            mesh.rotation.set((1 - e) * 0.9, (1 - e ** 1.3) * Math.PI * 2, 0);
            // light goes over it, once it can be looked at
            uSheen.value = ((now - BAR - 20) % 74) / 26 - 1;
          }
        }
        if (!leaving) {
          // and the low hit under that beat is felt on what is loud
          if (to && (how === "slam" || how === "pop"))
            grow *= 1 + ring(now - BEAT * 2, 0.3, 0.6) * 0.06;
          if (!to && how === "pop") up += hop(now) * UNIT;
        }
        put(piece, aside, up, grow);
        if (!to && how === "pop" && shut(now)) mesh.scale.y *= 0.12;
        mesh.rotation.z = lean - piece.turn;
        uSeen.value = clamp(seen, 0, 1);
      }
  }

  /** Where it is on its poster, or that many pixels away from it. */
  function put({ mesh, x, y, w, h, z }: Piece, aside = 0, up = 0, grow = 1) {
    const near = (1 - z / distance) / UNIT;
    mesh.position.set(
      (x + w / 2 + aside - WIDTH / 2) * near,
      (HEIGHT / 2 - y - h / 2 - up) * near,
      z,
    );
    mesh.scale.setScalar(near * grow);
  }

  function look(to: number, now: number) {
    const frame = to * BAR + now;
    const [x, y, back, roll] = flights[to]?.move.camera ?? [0, 0, 0, 0];
    const trip = arch(along(now, -LEAD, 1)) ** 1.5;
    // it drifts while there is something to read, and the beat pushes it
    const slams = pieces[to].filter(({ how }) => /slam|stick/.test(how));
    const shake = [0, ...slams.map((line) => line.at)].reduce(
      (sum, when, i) =>
        sum +
        (now > when ? Math.exp((when - now) * 0.4) * (i ? 0.16 : 0.5) : 0),
      0,
    );
    const hard = to ? shake : 0;
    const push = along(now, 0, to === last() ? BAR * 3 : BAR - LEAD) * 0.035;
    const pulled = 1 - (now < 0 ? 0.035 * (1 - along(now, -LEAD, 0)) : push);
    camera.position.set(
      Math.sin(frame / 37) * 1.1 + x * trip + Math.sin(now * 2.6) * hard * 0.5,
      Math.sin(frame / 53 + 1) * 0.6 +
        y * trip +
        Math.sin(now * 3.1 + 1) * hard * 0.5,
      (distance + back * trip) * pulled - hard * 0.8,
    );
    camera.lookAt(0, 0, 0);
    camera.rotateZ(roll * trip + Math.sin(now * 2.2) * hard * 0.012);

    const [fx, fy] = flights[to]?.move.from ?? [0, 0];
    const corners = [0, WIDTH].flatMap((cx) =>
      [0, HEIGHT].map((cy) => Math.hypot(cx - fx, cy - fy)),
    );
    const out = fx < 0 || fx > WIDTH || fy < 0 || fy > HEIGHT;
    // a far away point makes a straight front, that starts where the page does
    uFlood.value.set(
      fx,
      fy,
      out ? Math.min(...corners) : 0,
      Math.max(...corners),
    );
    uDone.value = to ? along(now, -LEAD + 3, 2) : 1;
  }

  /** The film at a moment, in frames. */
  function shoot(moment: number) {
    const to = Math.min(last(), Math.max(0, Math.floor((moment + LEAD) / BAR)));
    const now = moment - to * BAR;
    const from = Math.max(0, to - 1);
    pose(to, now);
    say(to, now);
    look(to, now);
    colors.uOld.value.copy(grounds[from].color);
    colors.uNew.value.copy(grounds[to].color);
    colors.uCrest.value
      .copy(grounds[to].color)
      .lerp(new THREE.Color(1, 1, 1), 0.45);
    if (now < -LEAD / 2) lay(from, to);
    else lay(to, from);
    // once around on every two bars, and quick when they fly
    const turn = (moment / BAR) * Math.PI;
    coat.shared.uLight.value.set(
      Math.sin(turn) * 0.8,
      Math.cos(turn * 1.5) * 0.5,
    );
    render();
  }

  /** A poster as it is on paper, with everything on it where it is for good. */
  function pin(at: number) {
    const { crowd, floor: ground } = casts[at];
    for (let i = 0; i < most; i++)
      matrix
        .compose(
          b.fromArray(crowd.at, i * 3),
          one.fromArray(crowd.turn, i * 4),
          size.fromArray(crowd.size, i * 3),
        )
        .toArray(matrices, i * 16);
    color.set(crowd.color);
    squares.instanceMatrix.needsUpdate = true;
    if (squares.instanceColor) squares.instanceColor.needsUpdate = true;
    renderer.shadowMap.autoUpdate = true;
    floor.position.y = ground;
    for (const [poster, some] of pieces.entries())
      for (const piece of some) {
        const { uSeen, uNext, uSheen } = piece.mesh.material.uniforms;
        piece.mesh.visible = poster === at;
        uSeen.value = 1;
        uNext.value = true;
        uSheen.value = 9;
        piece.mesh.rotation.set(0, 0, -piece.turn);
        put(piece);
      }
    studio.print(grounds[at].shade);
    camera.position.set(0, 0, distance);
    camera.rotation.set(0, 0, 0);
    uDone.value = 1;
    // the water of the next ground is past every corner
    uFlood.value.set(0, 0, 0, Math.hypot(WIDTH, HEIGHT));
    colors.uNew.value.copy(grounds[at].color);
    lay(at, at);
  }

  return {
    /** Takes a poster and keeps what moves of it. Says how many there are. */
    add(plate: Plate) {
      const { ground, ink, shot, stickers } = plate;
      const [paper, words] = [plate.paper, plate.words].map(held);
      const marks = plate.marks && held(plate.marks);
      casts.push(castOf(shot));
      const at = casts.length - 1;
      const [small, pen] = blank(WIDTH / 8, HEIGHT / 8);
      for (const layer of [words, marks])
        if (layer) pen.drawImage(layer, 0, 0, WIDTH / 8, HEIGHT / 8);
      const near = new THREE.CanvasTexture(small);
      near.generateMipmaps = false;
      near.minFilter = THREE.LinearFilter;
      const color = raw(ground);
      grounds.push({
        color,
        shade: new THREE.Color(ground),
        ink: lightOf(ink),
        words: near,
      });
      const colors = { uOn: { value: color }, uIn: { value: raw(ink) } };

      // what is on the card lies on it, at the back
      const deep = stickers ? BACK : 0;
      const said = partsOf(words, 25, 1);
      // the first big lines in a row are the title
      const title = said.findIndex(({ h }) => h > BIG);
      const rest = said.findIndex(({ h }, i) => i > title && h <= BIG);
      const lines = said.map((part, i) => {
        const loud = i >= title && (rest < 0 || i < rest);
        return pieceOf(words, part, deep, loud ? "slam" : "rise", colors);
      });
      const before = pieces[at - 1] ?? [];
      for (const line of lines) {
        // what opens the film is there from the first frame, its cover
        if (!at) line.stayed = true;
        const same = before.find((piece) => alike(piece, line));
        if (!same) continue;
        same.stays = true;
        line.stayed = true;
      }
      const loud = lines.filter(({ how, stayed }) => how === "slam" && !stayed);
      loud.forEach((line, i) => {
        line.at = i * (loud.length > 3 ? BEAT / 4 : BEAT / 2);
      });
      const quiet = lines.filter(
        ({ how, stayed }) => how === "rise" && !stayed,
      );
      quiet.forEach((line, i) => {
        line.at = 6 + i * 2;
      });
      const written = marks
        ? partsOf(marks, 5, 5)
            .map((part) => pieceOf(marks, part, FRONT + 0.1, "pop", colors))
            .sort((a, b) => b.w * b.h - a.w * a.h)
        : [];
      written.forEach((mark, i) => {
        // all of them by the second beat, however many
        mark.at = 6 + i * Math.min(2, 20 / written.length);
        mark.stayed = !at;
      });
      const stuck = (stickers ?? []).map(({ page, spot, turn }, i) => {
        const whole = { x: 0, y: 0, w: spot.w, h: spot.h };
        const piece = pieceOf(page, whole, deep, "stick", colors, turn);
        page.close();
        const at = stampsOf(stickers?.length ?? 0)[i];
        return Object.assign(piece, spot, { at });
      });
      const whole = { x: 0, y: 0, w: WIDTH, h: HEIGHT };
      pieces.push([
        pieceOf(paper, whole, BACK, stickers ? "card" : "page", colors),
        ...lines,
        ...written,
        ...stuck,
      ]);
      if (at) flights.push(flightTo(at, Boolean(stickers)));
      return casts.length;
    },

    /** The picture of a poster, on the canvas. */
    still(at: number, on: Finish) {
      finish = on;
      pin(at);
      coat.shared.uLight.value.set(...BEST[on]);
      render();
    },

    /** What a poster is made of, to be lit somewhere else: its paper, its squares,
     *  its words and its stickers. */
    peel(at: number): ImageBitmap[] {
      finish = "matte";
      pin(at);
      coat.wear("matte");
      return [PRINTED, SQUARES, WORDS, STUCK].map((layer) => {
        renderer.clear();
        if (layer === PRINTED) renderer.render(backdrop, SCREEN);
        camera.layers.set(layer);
        renderer.render(scene, camera);
        return canvas.transferToImageBitmap();
      });
    },

    frames: () => framesOf(casts.length),

    /** Gets what it draws with ready, without holding the page while at it. */
    async warm() {
      camera.layers.enableAll();
      await renderer.compileAsync(scene, camera);
      for (const part of [backdrop, ...coat.parts])
        await renderer.compileAsync(part, SCREEN);
    },

    /** Draws a frame on the canvas. What goes fast is many `takes` of it. */
    draw(frame: number, takes: number, on: Finish) {
      finish = on;
      const since = ((frame + LEAD) % BAR) - LEAD;
      const ended = frame >= casts.length * BAR;
      renderer.shadowMap.autoUpdate = true;
      if (ended || frame < 5 || since >= 10) return shoot(frame);
      renderer.setRenderTarget(trail);
      renderer.clear();
      renderer.setRenderTarget(null);
      uPage.value = take;
      uPart.value = 1 / takes;
      for (let i = 0; i < takes; i++) {
        shoot(frame + (i / takes - 0.5) * 0.7);
        renderer.shadowMap.autoUpdate = false; // one for all of them will do
        renderer.copyFramebufferToTexture(take);
        renderer.setRenderTarget(trail);
        renderer.render(sum, SCREEN);
        // Waits for the GPU on every take. With all of them in its queue, the
        // page would have to wait for them to draw a frame of its own.
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, pixel);
        renderer.setRenderTarget(null);
      }
      uPage.value = trail.texture;
      uPart.value = 1;
      renderer.clear();
      renderer.render(sum, SCREEN);
    },
  };
}

export type Film = ReturnType<typeof createFilm>;
