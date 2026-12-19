// Where each animal lives, in the window of the last card, and in squares like it.
// A pop-up book: the hills lie flat on the card and everything else comes out of
// it, so it all slides apart when the card leans.

import type { PetName } from "@/lib/pet";
import { FLAME, GRASS, PAPER, SPONSOR, STAR, sink, WARNING } from "./colors";

type Way = "sway" | "float" | "rise" | "bounce" | "twinkle";

/** A square on the animal's own grid, from its feet up. */
export type Bit = {
  x: number;
  y: number;
  /** How far out of the card its front is. */
  z: number;
  s: number;
  color: string;
  way?: Way;
  /** How high on the thing it is part of, and when that one begins to move. */
  up: number;
  beat: number;
};

/** The window, in columns and rows of that grid. */
export const VIEW = { left: -12, right: 17, top: 15 };
export const FLAT = 0.15;
/** As many squares as a world can have: the film keeps room for them. */
export const MOST = 384;

const LEAF = "#2bb04c";
const WOOD = "#8f5a36";
const SAND = "#ffe2a8";
const CORAL = "#ff4f64";
const SEA = "#54b8ff";
const MOON = "#fff3b8";
const DUSK = sink("#7a1f5c", SPONSOR, 0.45);
const DEEP = sink("#7a1f5c", SPONSOR, 0.2);

const INKS: Record<string, string> = {
  w: PAPER,
  g: LEAF,
  G: GRASS,
  y: STAR,
  o: WARNING,
  r: CORAL,
  b: SEA,
  t: WOOD,
  x: "#12161c",
};

const flat = (x: number, y: number, color: string): Bit => ({
  x,
  y,
  z: FLAT,
  s: 1,
  color,
  up: 0,
  beat: 0,
});

/** A hill, a sun, a moon: the part of it that is in sight. */
function disc(cx: number, cy: number, r: number, color: string) {
  const bits: Bit[] = [];
  for (let y = 0; y <= VIEW.top; y++)
    for (let x = VIEW.left; x <= VIEW.right; x++)
      if (Math.hypot(x - cx, y - cy) < r) bits.push(flat(x, y, color));
  return bits;
}

const block = (x: number, y: number, w: number, h: number, color: string) =>
  Array.from({ length: w * h }, (_, i) =>
    flat(x + (i % w), y + Math.floor(i / w), color),
  );

/** Something drawn in squares, that comes `z` out of the card. */
function thing(rows: string, x: number, y: number, z: number, way?: Way) {
  const lines = rows.split("/");
  return lines.flatMap((line, at) =>
    [...line].flatMap((ink, i): Bit[] => {
      const up = lines.length - 1 - at;
      const color = INKS[ink];
      return color
        ? [{ x: x + i, y: y + up, z, s: 1, color, way, up, beat: x * 1.7 }]
        : [];
    }),
  );
}

/** Little ones, each at a time of its own. */
const specks = (places: number[][], color: string, s: number, way?: Way) =>
  places.map(
    ([x, y], i): Bit => ({ x, y, z: 0.9, s, color, way, up: 0, beat: i * 2.4 }),
  );

const pine = (x: number, y: number, color: string) =>
  [0, 1, 1, 2, 2, 3, 3].flatMap((half, down) =>
    block(x - half, y - down, half * 2 + 1, 1, color),
  );

const rows = (count: number, row: (up: number) => string) =>
  Array.from({ length: count }, (_, i) => row(count - 1 - i)).join("/");
const weed = (high: number) =>
  rows(high, (up) => ["gg.", ".g.", ".gg", ".g."][up % 4]);
const flower = (petal: string, stem: number) =>
  `.${petal}.${petal}./${petal}${petal}y${petal}${petal}/.yyy./${petal}${petal}y${petal}${petal}/.${petal}.${petal}./${rows(stem, (up) => ["..g..", "g.g..", ".gg.."][up % 3])}`;
const daisy = (petal: string) =>
  `.${petal}./${petal}y${petal}/.${petal}./.g./gg.`;

const CLOUD = "..www.../wwwwwww.";
const PUFF = ".ww../wwwww";
const FISH = "o..ooo./oooooxo/o..ooo.";
const FRY = "y.yy/.yyx/y.yy";
const REEF = "r...r../rr.rr.r/.r.r.rr/.rrrrr./..rrr../..rrr..";
const CARROT = "g.g/.g./ooo/ooo/.o.";
const FENCE =
  "w..w..w..w../wwwwwwwwwwww/w..w..w..w../wwwwwwwwwwww/w..w..w..w..";
const KENNEL =
  "....r..../...rrr.../..rrrrr../.rrrrrrr./rrrrrrrrr/.wwxxxww./.wxxxxxw./.wxxxxxw./.wxxxxxw.";
const PALM = `.ggg.ggg./ggGgggGgg/gg.ggg.gg/g...t...g/${rows(10, () => "....t")}`;
const CRAB = "r.....r/rr.r.rr/..xrx../.rrrrr./.r.r.r.";
const YARN = ".rrr./rwrrr/rrwrr/rrrwr/.rrr.";

const meadow = [
  ...disc(-9, -8, 11.5, LEAF),
  ...disc(4, -20, 22, LEAF),
  ...disc(18, -9, 11.5, GRASS),
];

const WORLDS: Record<PetName, Bit[]> = {
  // in a lot of projects at once: the one with arms for all of them
  octopus: [
    ...disc(-12, -1, 9, DUSK),
    ...disc(18, -2, 9, DUSK),
    ...disc(-7, -11, 13.4, SAND),
    ...disc(10, -16, 17.6, SAND),
    ...thing(weed(9), -12, 1, 1.4, "sway"),
    ...thing(weed(5), -3, 1, 1.4, "sway"),
    ...thing(weed(11), 15, 0, 2.4, "sway"),
    ...thing(REEF, -10, 0, 2.2),
    ...thing(FISH, -9, 11, 2.6, "float"),
    ...thing(FRY, -5, 8, 1.6, "float"),
    ...specks(
      [
        [-11, 1],
        [1, 6],
        [16, 2],
        [-1, 11],
        [13, 9],
        [2, 14],
      ],
      sink(PAPER, SPONSOR, 0.15),
      0.55,
      "rise",
    ),
  ],
  // there every day
  bee: [
    ...meadow,
    ...thing(CLOUD, -11, 13, 1.4, "float"),
    ...thing(flower("w", 4), -12, 0, 1.4, "sway"),
    ...thing(flower("r", 2), -6, 0, 2.6, "sway"),
    ...thing(daisy("w"), 0, 0, 1.6, "sway"),
    ...thing(flower("r", 3), 13, 0, 2.6, "sway"),
    // the way it came
    ...specks(
      Array.from({ length: 11 }, (_, i) => [
        -8 + i * 0.85 - 2 * Math.sin(i * 0.62),
        11 + 1.2 * Math.cos(i * 0.62),
      ]),
      PAPER,
      0.6,
      "twinkle",
    ),
  ],
  // awake when nobody is
  owl: [
    ...disc(-6, 10, 4.4, MOON),
    ...disc(-9, -6, 11, DUSK),
    ...disc(16, -5, 11, DUSK),
    ...pine(-10, 8, DEEP),
    ...pine(-3, 6, DEEP),
    ...pine(16, 10, DEEP),
    ...block(VIEW.left, 0, 30, 1, WOOD),
    ...thing("g./gg/.t", -8, 0, 1.6, "sway"),
    ...thing(".g/gg/t.", 14, 0, 2, "sway"),
    ...specks(
      [
        [-11.2, 14],
        [-11, 10.6],
        [-0.6, 13.4],
        [0.2, 9.4],
        [-1.6, 15],
        [5.5, 15],
        [10, 14.6],
        [16.6, 14],
        [15.6, 11.6],
      ],
      PAPER,
      0.5,
      "twinkle",
    ),
  ],
  // up before the sun
  rooster: [
    ...disc(-6, 2, 13, "#ffb59c"),
    ...disc(-6, 2, 10.4, FLAME),
    ...disc(-6, 2, 8, STAR),
    ...meadow,
    ...thing(FENCE, -12, 0, 1.4),
    ...thing(daisy("r"), -6, 0, 2.6, "sway"),
    ...thing(daisy("w"), 15, 0, 2.2, "sway"),
    ...thing(PUFF, 13, 13, 1.4, "float"),
  ],
  // the whole year after the same one
  dog: [
    ...disc(-3, 12.5, 3.4, STAR),
    ...meadow,
    ...thing(CLOUD, -11, 12, 1.4, "float"),
    ...thing(KENNEL, -12, 1, 1.6),
    ...thing("ww..ww/wwwwww/ww..ww", -5, 0, 2.8),
    ...thing("bb/bb", -1, 3, 2, "bounce"),
    ...thing(daisy("w"), 15, 0, 2.2, "sway"),
  ],
  // half of the year in a few leaps
  rabbit: [
    ...meadow,
    ...thing(CLOUD, -11, 12, 1.8, "float"),
    ...thing(PUFF, -3, 10, 1.2, "float"),
    ...thing(CARROT, -12, 0, 1.6, "sway"),
    ...thing(
      "..g.g../...g.../.ooooo./.ooooo./..ooo../..ooo../...o...",
      -8,
      0,
      2.8,
      "sway",
    ),
    ...thing(CARROT, 15, 0, 2.6, "sway"),
  ],
  // when it feels like it
  cat: [
    ...disc(-6, 11.5, 3.4, MOON),
    ...[10, 6, 8, 5, 9, 4, 6, 3, 9, 12].flatMap((high, i) => {
      const from = VIEW.left + i * 3;
      return [
        ...block(from, 0, 3, high, i % 2 ? DUSK : DEEP),
        ...Array.from({ length: Math.floor((high - 1) / 2) }, (_, floor) =>
          flat(from + ((i + floor) % 2) * 2, floor * 2 + 1, MOON),
        ),
      ];
    }),
    ...thing(YARN, -10, 0, 2.6),
    ...specks(
      Array.from({ length: 12 }, (_, i) => [
        -5 + i * 0.5,
        0.2 + Math.sin(i * 1.1) * 0.4,
      ]),
      CORAL,
      0.5,
    ),
    ...specks(
      [
        [-11, 14],
        [-0.6, 14],
        [-11.4, 11],
        [5, 14.6],
        [10, 15],
        [16, 14.4],
      ],
      PAPER,
      0.5,
      "twinkle",
    ),
  ],
  // a little at a time
  turtle: [
    ...disc(1, 4, 6.4, STAR),
    ...block(VIEW.left, 0, 30, 4, SEA),
    ...block(VIEW.left, 2, 30, 1, sink(PAPER, SEA, 0.5)),
    ...disc(-10, -8, 11, SAND),
    ...disc(12, -24, 25.4, SAND),
    ...thing(PALM, -12, 0, 1.6, "sway"),
    ...thing(CRAB, -6, 0, 2.6, "float"),
    ...thing(CLOUD, 1, 13, 1.4, "float"),
    ...thing("o.o/.o./o.o", 15, 0, 1.6),
  ],
};

/** All of a world, the flat part first, cut by the frame and with one square to a
 *  place: the last to be put there. */
export function worldOf(pet: PetName): Bit[] {
  const ground = new Map<string, Bit>();
  const out: Bit[] = [];
  for (const bit of WORLDS[pet])
    if (bit.z > FLAT) out.push(bit);
    else if (bit.x >= VIEW.left && bit.x <= VIEW.right)
      ground.set(`${bit.x} ${bit.y}`, bit);
  return [...ground.values(), ...out];
}

/** Where it is at this moment, with the card leaning this much. */
export function stirred(bit: Bit, time: number, lean: number) {
  const { x, y, s, up, beat } = bit;
  switch (bit.way) {
    case "sway": {
      const wind = Math.sin(time * 1.7 + beat) * 0.04 + lean * 0.16;
      return { x: x + wind * up ** 1.3, y, s };
    }
    case "float":
      return {
        x: x + Math.sin(time * 0.8 + beat) * 0.45,
        y: y + Math.sin(time * 1.4 + beat) * 0.2,
        s,
      };
    case "rise": {
      const high = (y + time * 1.6) % VIEW.top;
      return { x, y: high, s: s * Math.sin((high / VIEW.top) * Math.PI) };
    }
    case "bounce":
      return { x, y: y + Math.abs(Math.sin(time * 3 + beat)) * 2.4, s };
    case "twinkle":
      return { x, y, s: s * (0.75 + Math.sin(time * 3 + beat) * 0.25) };
    default:
      return { x, y, s };
  }
}
