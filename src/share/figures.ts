// What the squares build on a poster. On the screen they say it by moving; here
// they have one still to say it all. Pure geometry in the poster's pixels, with y
// up, so it goes negative.

import { FLAME, INK, LAWN, PAPER, SPONSOR, sink } from "@/story/colors";
import {
  around,
  type Box,
  deal,
  flat,
  number,
  rowOf,
  type Slot,
  bubble as speech,
  towers,
} from "@/story/shapes";
import { CARD, STAND, type Sticker } from "./sticker";

export type Figure =
  /** A number as tall as it goes, with the moon over it if it is a time. */
  | { kind: "digits"; text: string; moon?: number }
  /** The biggest day beside a normal one, as much bigger as it was busier. */
  | { kind: "giant"; day: number; times: number }
  /** The days of a streak, about to fall if it ended. */
  | { kind: "tower"; first: number; length: number; stands: boolean }
  /** A column per weekday, Sunday first. */
  | { kind: "columns"; totals: number[]; best: number }
  /** A speech bubble made of the number 1 language's share of the year. */
  | { kind: "bubble"; shares: number[]; best: number }
  /** The age in candles on a cake, as much of each language as there is. */
  | { kind: "cake"; age: string; shares: number[]; colors: string[] }
  /** The one at the end of a race, in the wind. */
  | { kind: "flag" }
  /** A word in toy blocks, a letter on each, again and again. */
  | { kind: "blocks"; word: string }
  /** Two days cheek to cheek, the second this big next to the first. */
  | { kind: "duo"; size: number; color: string }
  /** The trading cards in a hand, with the one at `first` in front: they are
   *  printed, and its animal stands on it. */
  | { kind: "hand"; stickers: Sticker[]; first: number };

/** Where a day goes, how much it leans and what it wears, when that isn't what
 *  it wears on the screen. */
export type Pose = Slot & { turn?: number; shade?: string };

/** Something to write on or to give a face to. */
export type Part = Box & { turn?: number; letter?: string };

type Built = {
  /** By day. The ones left out stay in the pile. */
  poses: (Pose | undefined)[];
  /** In the order of the figure. */
  parts: Part[];
  /** How high the pile at its foot goes, if there is one. */
  brim?: number;
  /** Where it ends, when the words go under it. */
  foot?: number;
};

const MOON = "#fff3b8";
const WALL = 350; // from the front of the tray to the wall behind
/** How far back a square stands with its back on the wall: there its shadow is
 *  as long as it is thick, and no longer. */
const against = (s: number) => Math.min(0, s - WALL);

const order = (count: number) => Array.from({ length: count }, (_, i) => i);

const partOf = ({ x, y, s, turn }: Pose): Part => ({ x, y, w: s, h: s, turn });

function digits(
  text: string,
  moon: number | undefined,
  count: number,
  box: Box,
): Built {
  const poses: Built["poses"] = Array(count);
  const days = order(count).filter((day) => day !== moon);
  const night = moon !== undefined;
  const slots = flat(text, days.length, box);
  const { x, y, w, h } = around(slots);
  // a short one starts at the left, and all of them at the top
  const aside = x - w / 2 - (box.x - box.w / 2);
  const down = box.y + box.h / 2 - (y + h / 2);
  slots.forEach((slot, i) => {
    poses[days[i]] = {
      ...slot,
      x: slot.x - aside,
      y: slot.y + down,
      z: against(slot.s),
      shade: night ? LAWN : undefined,
    };
  });
  // the days that aren't in it are the stars, or a heap at the foot of the
  // poster, and no word goes where they are
  days.slice(slots.length).forEach((day, i, { length }) => {
    const [a, b, c] = [1, 2, 3].map(
      (k) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1,
    );
    poses[day] = night ? star(i, a, b, c) : fallen(i, length, a, b, c);
  });
  const foot = box.y + box.h / 2 - h;
  if (!night) return { poses, parts: [], foot };
  // under the words, looking up at the time
  const up = { x: 760, y: -1580, z: -60, s: 360, turn: 0.13, shade: MOON };
  poses[moon] = up;
  return { poses, parts: [partOf(up)], foot };
}

function star(i: number, a: number, b: number, c: number): Pose {
  const s = 6 + c ** 3 * 20;
  return {
    x: a * 1080,
    y: i % 3 ? -1400 - b * 520 : -b * 240,
    z: against(s),
    s,
    turn: c,
    shade: MOON,
  };
}

/** One of a heap of so many: two deep, laid like bricks so that none goes into
 *  another, and as tall for a few big ones as for a lot of small ones. */
function fallen(
  i: number,
  many: number,
  a: number,
  b: number,
  c: number,
): Pose {
  const pitch = Math.min(110, Math.sqrt(1_080_000 / many));
  const s = pitch * 0.9;
  const across = Math.ceil(1080 / pitch) + 1;
  const behind = i % 2;
  const at = Math.floor(i / 2);
  const row = Math.floor(at / across);
  const top = (row + 1) * across * 2 >= many;
  // the last row has holes here and there, and is where they lie as they fell
  const col = top ? (at * (across % 7 ? 7 : 5)) % across : at % across;
  return {
    x: (col + ((row + behind) % 2) / 2 + (a - 0.5) * 0.24) * pitch,
    y: -1920 + (0.4 + (row + behind / 2) * 0.92 + b * 0.2) * pitch,
    // and no two neighbours at the same depth
    z: -behind * s * 1.1 + ((at * 2 + row) % 3) * s * 0.3,
    s,
    turn: (c - 0.5) * (top ? 1.4 : 0.7),
  };
}

function giant(day: number, times: number, count: number, box: Box): Built {
  const shrunk = 1 / Math.sqrt(times);
  // on its head while it is small enough to be carried, else side by side on
  // top of all the other days
  const on = shrunk < 0.42;
  const big = on
    ? Math.min(box.w, box.h, 290 / shrunk)
    : box.w / (1 + shrunk) - 20;
  const small = big * shrunk;
  const floor = box.y - box.h / 2 + (on ? 0 : 360);
  const pair: Pose[] = [
    {
      x: on ? box.x : box.x - box.w / 2 + big / 2,
      y: floor + big / 2,
      z: 0,
      s: big,
      shade: PAPER,
    },
    {
      x: box.x + (on ? big * 0.45 : box.w / 2) - small / 2,
      y: floor + (on ? big : 0) + small / 2,
      z: 0,
      s: small,
      shade: PAPER,
    },
  ];
  const poses: Built["poses"] = Array(count);
  poses[day] = pair[0];
  poses[day ? day - 1 : 1] = pair[1];
  return { poses, parts: pair.map(partOf), brim: on ? undefined : floor + 10 };
}

function tower(
  first: number,
  length: number,
  stands: boolean,
  count: number,
  box: Box,
): Built {
  // the last day stands on all the others, never too small to have a face
  const under = length - 1;
  const tall = stands ? box.h : box.h / 1.06; // coming apart, it is taller
  const [face, narrow] = [118, Math.max(1, Math.floor(Math.sqrt(length / 4)))];
  const shapes = [0, 1, 2, 3].map((more) => {
    const wide = narrow + more;
    const rows = Math.ceil(under / wide);
    const cell = Math.min(
      box.w / wide,
      tall / (rows + 1),
      (tall - face) / rows,
    );
    return { wide, rows, cell, ledge: ((under - 1) % wide) + 1 };
  });
  const { wide, rows, cell } =
    shapes.find(({ cell, ledge }) => ledge * cell > face * 0.8) ?? shapes[0];
  const head = Math.max(cell, Math.min(face, box.w));

  const build = (lean: number) => {
    let [x, y] = [box.x - box.w / 2 + (wide * cell) / 2, box.y - box.h / 2];
    const placed: Pose[] = [];
    for (let floor = 0; floor <= rows; floor++) {
      // each floor leans a little more than the one under it, and the last ones
      // are already coming off
      const high = (floor + 1) / (rows + 1);
      const turn = lean * high ** 1.7;
      const loose = lean ? Math.max(0, high - 0.72) * cell * 1.3 : 0;
      const s = floor < rows ? cell : head;
      const step = (floor ? cell / 2 : 0) + s / 2 + loose;
      x += Math.sin(turn) * step;
      y += Math.cos(turn) * step;
      const across = floor < rows ? Math.min(wide, under - placed.length) : 1;
      for (let i = 0; i < across; i++) {
        const aside =
          (i * cell + (s - wide * cell) / 2) * (1 + loose / cell / 2);
        placed.push({
          x: x + Math.cos(turn) * aside,
          y: y - Math.sin(turn) * aside,
          z: against(s) / 2,
          s: s * 0.97,
          turn: -turn - loose * 0.0022 * ((i % 3) - 1),
        });
      }
    }
    return placed;
  };
  // as far as it can lean with every day in sight
  let lean = stands ? 0 : 0.48;
  let placed: Pose[];
  do {
    lean = Math.max(0, lean - 0.02);
    placed = build(lean);
  } while (
    lean > 0.04 &&
    placed.some(({ x, s }) => x + s * 0.62 > box.x + box.w / 2)
  );

  const last = { ...placed[under], shade: PAPER };
  const poses: Built["poses"] = Array(count);
  [...placed.slice(0, under), last].forEach((pose, i) => {
    poses[first + i] = pose;
  });
  return { poses, parts: [partOf(last)] };
}

function columns(
  totals: number[],
  best: number,
  count: number,
  box: Box,
  dim: string,
): Built {
  const groups = totals.map((_, weekday) =>
    order(count).filter((day) => rowOf(day) === weekday),
  );
  const most = Math.min(...groups.map((group) => group.length));
  const parts = totals.map((total) =>
    Math.max(1, Math.round((most * total) / totals[best])),
  );
  const lane = box.w / totals.length;
  const boxes = totals.map((_, weekday) => ({
    ...box,
    x: box.x + (weekday - 3) * lane,
    w: lane * 0.97,
  }));
  const raised = towers(parts, boxes, 1);
  const first = raised[best][0].y;
  const floor = raised[best].findIndex(({ y }) => y !== first); // how wide it is
  const built = raised.map((slots, weekday) => {
    if (floor < 0) return slots;
    // a floor that isn't full would be a broken forehead, and one that came close
    // is still a floor short: only one is the best
    const whole = (many: number) => many - (many % floor);
    const high = weekday === best ? slots.length : raised[best].length - floor;
    return slots.slice(0, Math.max(floor, whole(Math.min(slots.length, high))));
  });
  const poses: Built["poses"] = Array(count);
  built.forEach((slots, weekday) => {
    slots.forEach((slot, i) => {
      poses[groups[weekday][i]] = {
        ...slot,
        z: against(slot.s), // nobody in anybody's shadow
        shade: weekday === best ? undefined : dim,
      };
    });
  });
  return { poses, parts: built.map(around) };
}

function bubble(
  shares: number[],
  best: number,
  count: number,
  box: Box,
  shade: string,
): Built {
  const dealt = deal(shares, count); // the same days it has on the screen
  const first = dealt.slice(0, best).reduce((a, b) => a + b, 0);
  const said = speech(dealt[best], box);
  // there its tail hangs out of the box, and here it has to fit too
  const whole = around(said);
  const fit = Math.min(box.w / whole.w, box.h / whole.h);
  const placed = said.map(({ x, y, z, s }) => ({
    x: box.x + (x - whole.x) * fit,
    y: box.y + (y - whole.y) * fit,
    z: z * fit,
    s: s * fit,
    shade, // all of them, or the words on it would read worse here and there
  }));
  const poses: Built["poses"] = Array(count);
  placed.forEach((slot, i) => {
    poses[first + i] = slot;
  });
  return {
    poses,
    parts: [around(placed.slice(3))],
    brim: box.y - box.h / 2 - 10,
  };
}

/** A flame, in squares on their corners: how far up its wick and aside, how big
 *  and of what colour, in squares of the candle. The last one is its heart. */
const FIRE: [up: number, aside: number, size: number, shade: string][] = [
  [1.25, 0, 1.75, FLAME],
  [2.25, 0.18, 1.25, FLAME],
  [3.1, 0, 0.7, FLAME],
  [1, 0, 0.95, MOON],
];

/** The candles of an age, as big as they go, each from its feet up in the colours
 *  it is made of. They stand on a cake that goes off every side. */
function cake(
  age: string,
  shares: number[],
  colors: string[],
  count: number,
  box: Box,
): Built {
  const CAKE = 3; // rows of it in sight
  const digits = age.length * 7 - 1;
  const cell = Math.min(box.w / digits, box.h / (CAKE + 12 + 3.6));
  const foot = box.y - box.h / 2;
  const poses: Pose[] = [];
  const wide = Math.ceil(1080 / cell) + 1;
  for (let i = 0; i < CAKE * wide; i++) {
    const [x, down] = [i % wide, Math.floor(i / wide)];
    // the cream on top runs down here and there
    const cream = !down || (down === 1 && (x * 7) % 5 < 2);
    poses.push({
      x: box.x + (x - (wide - 1) / 2) * cell,
      y: foot + (CAKE - down - 0.5) * cell,
      z: 0,
      s: cell * 0.97,
      shade: cream ? PAPER : SPONSOR,
    });
  }

  const top = foot + CAKE * cell;
  const wax = count - poses.length - age.length * FIRE.length;
  const spot = { x: box.x, y: top + cell * 6, w: digits * cell, h: cell * 12 };
  const melted = number(age, wax, spot);
  // the same band across all the digits, as on the screen
  const bands = deal(shares, wax).flatMap((part, i) =>
    Array<string>(part).fill(colors[i]),
  );
  const up = order(wax).sort((a, b) => melted[a].y - melted[b].y);
  up.forEach((i, at) => {
    poses.push({ ...melted[i], shade: bands[at] });
  });

  const tips = melted.filter(({ y }) => y > top + cell * 11);
  [...age].forEach((_, digit) => {
    const from = box.x + (digit * 7 - digits / 2) * cell;
    const own = tips.filter(({ x }) => x > from && x < from + cell * 6);
    const x = own.reduce((sum, tip) => sum + tip.x, 0) / own.length;
    FIRE.forEach(([up, aside, s, shade], i) => {
      poses.push({
        x: x + aside * cell,
        y: top + (12 + up) * cell,
        z: -cell * (i === FIRE.length - 1 ? 0 : 1.2),
        s: cell * s,
        turn: Math.PI / 4,
        shade,
      });
    });
  });
  return { poses, parts: [] };
}

/** The whole year in black and white, hung from side to side. Every row is a
 *  chain of squares that follows the same wave a little later. */
function flag(count: number, box: Box): Built {
  const wide = Math.round(Math.sqrt((count * box.w) / box.h));
  const high = Math.floor(count / wide);
  const cell = box.w / (wide - 0.7);
  const poses: Pose[] = [];
  for (let y = 0; y < high; y++) {
    let x = box.x - box.w / 2;
    for (let at = 0; at < wide; at++) {
      const phase = ((x - box.x) / box.w) * 6.4 + y * 0.1 - 1;
      const turn = Math.atan(Math.cos(phase) * 0.36);
      poses.push({
        x,
        y:
          box.y +
          box.h / 2 -
          (y + 0.5) * cell +
          (Math.sin(phase) * 0.36 * box.w) / 6.4,
        z: -WALL * 0.4 + Math.sin(phase) * WALL * 0.3,
        s: cell * 0.98,
        turn,
        shade: (at + y) % 2 ? PAPER : INK,
      });
      x += cell * Math.cos(turn);
    }
  }
  return { poses, parts: [] };
}

/** The word on blocks across the box, once in white and then again and again,
 *  out of step and off the sides, for as long as there are days. */
function blocks(word: string, count: number, box: Box, dim: string): Built {
  const letters = [...word];
  const { length } = letters;
  const cell = box.w / length;
  const read = Math.max(1, Math.round((box.h * 0.34) / cell)); // in white
  const lines = Math.ceil(box.h / cell);
  const poses: Pose[] = [];
  const parts: Part[] = [];
  for (let line = 0; line < lines; line++) {
    const away = line - read;
    const off = away ? 2 : 0; // the letters that leave by each side
    for (let at = -off; at < length + off; at++) {
      if (poses.length === count) break;
      const sway = away ? 0 : Math.sin(at * 2.4);
      const pose: Pose = {
        x: box.x + (at + 0.5 - length / 2) * cell,
        y: box.y + box.h / 2 - (line + 0.5) * cell + sway * cell * 0.04,
        z: away ? against(cell) : 0,
        s: cell * 0.97,
        turn: sway * 0.07,
        shade: away ? dim : PAPER,
      };
      const letter =
        letters[
          (at + (away + lines) * Math.ceil(length / 3) + 2 * length) % length
        ];
      poses.push(pose);
      parts.push({ ...partOf(pose), letter: away ? letter : letters[at] });
    }
  }
  return { poses, parts };
}

/** So close to the picture that a tenth of each is out of it. */
function duo(size: number, color: string, count: number, box: Box): Built {
  const floor = box.y - box.h / 2;
  const big = Math.min(box.h, box.w / (0.9 + size * 0.9));
  const small = big * size;
  const left = box.x - box.w / 2 - big / 10;
  const pair: Pose[] = [
    {
      x: left + big / 2,
      y: floor + big / 2,
      z: 0,
      s: big,
      turn: -0.05,
      shade: PAPER,
    },
    {
      x: left + big + small / 2,
      y: floor + small / 2,
      z: 0,
      s: small,
      turn: 0.1,
      shade: color,
    },
  ];
  return {
    poses: [...pair, ...Array<undefined>(count - 2)],
    parts: pair.map(partOf),
  };
}

/** An animal in the window of the card that fills the box. The other days are at
 *  its foot. */
function standing({ cells }: Sticker, count: number, box: Box): Built {
  const size = box.w / CARD.w;
  const cell = STAND.cell * size;
  const feet = box.y + box.h / 2 - STAND.y * size;
  return {
    poses: cells.slice(0, count).map(({ x, y, color }) => ({
      x: box.x + (x - 7.5) * cell,
      y: feet + (y + 0.5) * cell,
      z: against(cell),
      s: cell * 0.97,
      shade: color,
    })),
    parts: [],
    brim: box.y - box.h / 2 + 30,
  };
}

/** Builds a figure inside its box, on a ground. */
export function build(
  figure: Figure,
  count: number,
  box: Box,
  { ground, ink }: { ground: string; ink: string },
): Built {
  const dim = sink(ink, ground, figure.kind === "blocks" ? 0.82 : 0.7);
  switch (figure.kind) {
    case "digits":
      return digits(figure.text, figure.moon, count, box);
    case "giant":
      return giant(figure.day, figure.times, count, box);
    case "tower":
      return tower(figure.first, figure.length, figure.stands, count, box);
    case "columns":
      return columns(figure.totals, figure.best, count, box, dim);
    case "bubble":
      return bubble(figure.shares, figure.best, count, box, ink);
    case "cake":
      return cake(figure.age, figure.shares, figure.colors, count, box);
    case "flag":
      return flag(count, box);
    case "blocks":
      return blocks(figure.word, count, box, dim);
    case "duo":
      return duo(figure.size, figure.color, count, box);
    case "hand":
      return standing(figure.stickers[figure.first], count, box);
  }
}
