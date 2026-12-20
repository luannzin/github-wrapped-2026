// What the squares build on a poster. On the screen they say it by moving; here
// they have one still to say it all. Pure geometry in the poster's pixels, with y
// up, so it goes negative.

import {
  DELETED,
  FLAME,
  INK,
  LAWN,
  PAPER,
  SPONSOR,
  STAR,
  sink,
} from "@/story/colors";
import type { Cell } from "@/story/pets";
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
  /** Somebody made of the whole year, each day in its shade. */
  | { kind: "me"; shades: string[] }
  /** A number as tall as it goes, with the moon over it if it is a time. */
  | { kind: "digits"; text: string; moon?: number }
  /** The biggest day beside a normal one, as much bigger as it was busier. */
  | { kind: "giant"; day: number; times: number }
  /** The days of a streak, about to fall if it ended. */
  | { kind: "tower"; first: number; length: number; stands: boolean }
  /** A column per weekday, Sunday first, but for the best: that one took off. */
  | { kind: "columns"; totals: number[]; best: number }
  /** A speech bubble made of the number 1 language's share of the year, and who
   *  says it, standing in the other languages. */
  | { kind: "bubble"; shares: number[]; best: number }
  /** The age in candles on a cake, as much of each language as there is. */
  | { kind: "cake"; age: string; shares: number[]; colors: string[] }
  /** The one at the end of a race, in the wind. */
  | { kind: "flag" }
  /** A word in toy blocks, a letter on each, again and again. */
  | { kind: "blocks"; word: string }
  /** Two days singing into the same microphone, the second this big next to the
   *  first. */
  | { kind: "duo"; size: number; color: string }
  /** An animal, up to its feet in the days that aren't in it. */
  | { kind: "animal"; cells: Cell[] }
  /** The trading cards in a hand, with the one at `first` in front: they are
   *  printed, and its animal stands on it. */
  | { kind: "hand"; stickers: Sticker[]; first: number };

/** Where a day goes, how much it leans and what it wears, when that isn't what
 *  it wears on the screen. */
export type Pose = Slot & { turn?: number; shade?: string };

/** Something to write on or to give a face to. */
export type Part = Box & { turn?: number; letter?: string };

type Built = {
  /** By day. The ones left out aren't in the picture. */
  poses: (Pose | undefined)[];
  /** In the order of the figure. */
  parts: Part[];
  /** Where it ends, when the words go under it. */
  foot?: number;
};

const MOON = "#fff3b8";
const JAM = sink(DELETED, SPONSOR, 0.2);
const WALL = 350; // from the front of the tray to the wall behind
/** How far back a square stands with its back on the wall: there its shadow is
 *  as long as it is thick, and no longer. */
const against = (s: number) => Math.min(0, s - WALL);

const order = (count: number) => Array.from({ length: count }, (_, i) => i);

const partOf = ({ x, y, s, turn }: Pose): Part => ({ x, y, w: s, h: s, turn });

/** Always the same luck for the same one, from 0 to 1. */
const luck = (i: number, throwing: number) =>
  Math.abs(Math.sin(i * 12.9898 + throwing * 78.233) * 43758.5453) % 1;

/** Puts the days that have no place yet in a heap at the foot of the poster, from
 *  side to side and never over `top`: what doesn't fit is out of the picture. Two
 *  deep, laid like bricks so that none goes into another, and as tall for a few
 *  big ones as for a lot of small ones. */
function heap(poses: Built["poses"], count: number, top: number) {
  const rest = order(count).filter((day) => !poses[day]);
  const many = rest.length;
  const room = Math.max(0, 1920 + top);
  const pitch = Math.max(64, Math.min(110, Math.sqrt((2160 * room) / many)));
  const s = pitch * 0.9;
  const across = Math.ceil(1080 / pitch) + 1;
  const rows = Math.ceil(many / across / 2);
  // the corner of the highest there can be, and the top of it seen from above
  const crest = (rows * 0.92 + 1.1) * pitch;
  const foot = -1920 - Math.max(0, crest - room);
  rest.forEach((day, i) => {
    const [a, b, c] = [1, 2, 3].map((throwing) => luck(i, throwing));
    const behind = i % 2;
    const at = Math.floor(i / 2);
    const row = Math.floor(at / across);
    const last = row === rows - 1;
    // the last row has holes here and there, and is where they lie as they fell
    const col = last ? (at * (across % 7 ? 7 : 5)) % across : at % across;
    poses[day] = {
      x: (col + ((row + behind) % 2) / 2 + (a - 0.5) * 0.24) * pitch,
      y: foot + (0.4 + (row + behind / 2) * 0.92 + b * 0.2) * pitch,
      // and no two neighbours at the same depth
      z: -behind * s * 1.1 + ((at * 2 + row) % 3) * s * 0.3,
      s,
      turn: (c - 0.5) * (last ? 1.4 : 0.7),
    };
  });
}

/** A drawing in squares of this size, around a point. A dot is nobody. */
function drawn(
  rows: string[],
  shades: Record<string, string>,
  { x, y, z, s, turn = 0 }: Pose,
): Pose[] {
  const [wide, high] = [rows[0].length, rows.length];
  return rows.flatMap((row, down) =>
    [...row].flatMap((ink, at) => {
      if (ink === ".") return [];
      const [dx, dy] = [at - (wide - 1) / 2, (high - 1) / 2 - down];
      return {
        x: x + (dx * Math.cos(turn) - dy * Math.sin(turn)) * s,
        y: y + (dx * Math.sin(turn) + dy * Math.cos(turn)) * s,
        z,
        s: s * 0.97,
        turn,
        shade: shades[ink],
      };
    }),
  );
}

/** As wide as the box and off the foot of the poster, with the days in lines, as
 *  small as they can be and still fill it. */
function me(shades: string[], count: number, box: Box): Built {
  let cols = 1;
  while (Math.floor(count / (cols + 1)) / (cols + 1) >= box.h / box.w) cols++;
  const cell = box.w / cols;
  const top = box.y + box.h / 2;
  const whole = count - (count % cols);
  return {
    poses: order(whole).map((day) => ({
      x: box.x + ((day % cols) - (cols - 1) / 2) * cell,
      y: top - (Math.floor(day / cols) + 0.5) * cell,
      z: -WALL * 0.3,
      s: cell * 0.97,
      shade: shades[day],
    })),
    parts: [{ x: box.x, y: top - box.w * 0.36, w: box.w, h: box.w }],
  };
}

function digits(
  text: string,
  moon: number | undefined,
  count: number,
  box: Box,
  said: number,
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
  const foot = box.y + box.h / 2 - h;
  // the days that aren't in it are the stars, or a heap under the words
  if (!night) {
    heap(poses, count, foot - said);
    return { poses, parts: [], foot };
  }
  days.slice(slots.length).forEach((day, i) => {
    const [a, b, c] = [1, 2, 3].map((throwing) => luck(i, throwing));
    const s = 6 + c ** 3 * 20;
    const y = i % 3 ? -1400 - b * 520 : -b * 240;
    poses[day] = { x: a * 1080, y, z: against(s), s, turn: c, shade: MOON };
  });
  // under the words, looking up at the time
  const up = { x: 760, y: -1580, z: -60, s: 360, turn: 0.13, shade: MOON };
  poses[moon] = up;
  return { poses, parts: [partOf(up)], foot };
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
  if (!on) heap(poses, count, floor + 40);
  return { poses, parts: pair.map(partOf) };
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

/** The week is a town that sleeps, and its best day flies over it: one of them is
 *  the hero, and all the others its cape. */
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
  const others = totals.map((total, weekday) => (weekday === best ? 0 : total));
  const second = others.indexOf(Math.max(...others));
  const parts = others.map((total) =>
    Math.max(1, Math.round((most * total) / (others[second] || 1))),
  );
  const town = Math.min(400, box.h * 0.4);
  const floor = box.y - box.h / 2;
  const lane = box.w / totals.length;
  const boxes = totals.map((_, weekday) => ({
    x: box.x + (weekday - 3) * lane,
    y: floor + town / 2,
    w: lane * 0.97,
    h: town,
  }));
  const raised = towers(parts, boxes, 1);
  const first = raised[second][0].y;
  const wide = raised[second].findIndex(({ y }) => y !== first);
  // a floor that isn't full would be a broken forehead
  const built = raised.map((slots) =>
    wide < 0
      ? slots
      : slots.slice(0, Math.max(wide, slots.length - (slots.length % wide))),
  );
  const poses: Built["poses"] = Array(count);
  built.forEach((slots, weekday) => {
    if (weekday === best) return;
    slots.forEach((slot, i) => {
      poses[groups[weekday][i]] = {
        ...slot,
        z: against(slot.s), // nobody in anybody's shadow
        shade: dim,
      };
    });
  });

  // it took off from its place in the week, to where there is more sky
  const way = best > 3 ? -1 : 1;
  const sky = box.h - town - 90; // over the names
  const s = Math.min(470, sky * 0.78);
  const hero: Pose = {
    x: box.x + way * (box.w / 2 - s * 0.62),
    y: floor + box.h - s * 0.62,
    z: 0,
    s,
    turn: way * 0.14,
    shade: PAPER,
  };
  const [day, ...cape] = groups[best];
  poses[day] = hero;
  // off the side of the picture, in the wind: the further from the hero, the
  // wider it is and the more it waves
  const across = 5;
  const long = cape.length / across;
  const cell = (s * 0.7) / across;
  const step = (box.w - s * 0.7) / long;
  cape.forEach((day, i) => {
    const [at, down] = [
      (i % across) - (across - 1) / 2,
      Math.floor(i / across),
    ];
    const far = down / long;
    const phase = down * 0.8 + at * 0.15;
    const tall = cell * (1 + far * 0.5);
    poses[day] = {
      x: hero.x - way * (s * 0.4 + down * step),
      y: hero.y - s * 0.04 + at * tall - Math.sin(phase) * far * cell * 0.8,
      z: -cell * 1.6 - Math.sin(phase + 1) * cell * 0.5,
      s: Math.max(tall, step) * 0.99,
      turn: way * Math.cos(phase) * far * 0.45,
      shade: STAR,
    };
  });
  return {
    poses,
    parts: built.map((slots, weekday) =>
      weekday === best ? partOf(hero) : around(slots),
    ),
  };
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
  const s = Math.min(250, box.h * 0.26);
  const under = s * 1.7; // what who says it and the heap take
  const air = { ...box, y: box.y + under / 2, h: box.h - under };
  const said = speech(dealt[best], air);
  // there its tail hangs out of the box, and here it has to fit too
  const whole = around(said);
  const fit = Math.min(air.w / whole.w, air.h / whole.h);
  const placed = said.map(({ x, y, z, s }) => ({
    x: air.x + (x - whole.x) * fit,
    y: air.y + (y - whole.y) * fit,
    z: z * fit,
    s: s * fit,
    shade, // all of them, or the words on it would read worse here and there
  }));
  const poses: Built["poses"] = Array(count);
  placed.forEach((slot, i) => {
    poses[first + i] = slot;
  });
  const tip = placed[2];
  const who: Pose = {
    x: tip.x + s * 0.3,
    y: tip.y - tip.s / 2 - s * 0.66,
    z: 0,
    s,
    turn: 0.09,
    shade: PAPER,
  };
  poses[(first + dealt[best]) % count] = who;
  heap(poses, count, who.y - s * 0.22);
  return { poses, parts: [around(placed.slice(3)), partOf(who)] };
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
  const CAKE = 6; // rows of it in sight
  const digits = age.length * 7 - 1;
  const cell = Math.min(box.w / digits, box.h / (CAKE + 12 + 3.6));
  const foot = box.y - box.h / 2;
  const poses: Pose[] = [];
  const wide = Math.ceil(1080 / cell) + 1;
  for (let i = 0; i < CAKE * wide; i++) {
    const [x, down] = [i % wide, Math.floor(i / wide)];
    // the cream on top runs down here and there, and there is jam in the middle
    const cream = !down || (down === 1 && (x * 7) % 5 < 2);
    poses.push({
      x: box.x + (x - (wide - 1) / 2) * cell,
      y: foot + (CAKE - down - 0.5) * cell,
      z: 0,
      s: cell * 0.97,
      shade: cream ? PAPER : down === 3 ? JAM : SPONSOR,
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

const MIC = [".lmlm.", "lmlmlm", "mlmlml", "lmlmlm", ".lmlm.", ".ssss."];
const METAL = { l: "#f0f3f6", m: "#9aa4af", s: STAR, d: INK };
const NOTES = [
  ["..#..", "..##.", "..#.#", "..#..", "###..", "###.."],
  [".######", ".######", ".#....#", ".#....#", "##...##", "##...##"],
];

/** Into the same microphone, with the rest of the year as the crowd. */
function duo(size: number, color: string, count: number, box: Box): Built {
  const floor = box.y - box.h / 2;
  const left = box.x - box.w / 2;
  // the sides take some of each, so that the microphone has room between them
  const inside = 0.8;
  const big = Math.min(box.h * 0.68, box.w / (inside * (1 + size) + 0.24));
  const small = big * size;
  const stand = floor + 190;
  const pair: Pose[] = [
    {
      x: left + big * (inside - 0.5),
      y: stand + big / 2,
      z: -60,
      s: big,
      turn: -0.08,
      shade: PAPER,
    },
    {
      x: left + box.w - small * (inside - 0.5),
      y: stand + small / 2,
      z: -60,
      s: small,
      turn: 0.1,
      shade: color,
    },
  ];
  const [right, next] = [left + big * inside, left + box.w - small * inside];
  const cell = big * 0.055;
  // its foot is out of the picture
  const high = Math.ceil((stand + small * 0.62 - floor) / cell);
  const pole = Array<string>(high - MIC.length).fill("..dd..");
  const mic = drawn([...MIC, ...pole], METAL, {
    x: (right + next) / 2,
    y: floor + (high / 2 - 1) * cell,
    z: 60,
    s: cell,
  });
  const over = stand + big * 1.08;
  const room = box.y + box.h / 2 - over;
  const notes = [
    { x: left + box.w * 0.6, y: over + room * 0.3, turn: -0.2, shape: 0 },
    { x: left + box.w * 0.84, y: over + room * 0.1, turn: 0.16, shape: 1 },
    { x: left + box.w * 0.2, y: over + room * 0.42, turn: 0.12, shape: 1 },
  ].flatMap(({ shape, ...at }) =>
    drawn(NOTES[shape], { "#": STAR }, { ...at, z: -120, s: 26 }),
  );
  const poses: Built["poses"] = [...pair, ...mic, ...notes];
  poses.length = count;
  heap(poses, count, stand + 60);
  return { poses, parts: pair.map(partOf) };
}

/** An animal in squares of this size, with its feet in the heap. */
function animal(cells: Cell[], count: number, box: Box): Built {
  const tall = cells[cells.length - 1].y + 1;
  const cell = Math.min(box.w / 16, box.h / tall);
  const feet = box.y - box.h / 2;
  return standing(cells, count, { x: box.x, feet, cell }, feet + cell * 0.7);
}

function standing(
  cells: Cell[],
  count: number,
  { x: middle, feet, cell }: { x: number; feet: number; cell: number },
  top: number,
): Built {
  const poses: Built["poses"] = cells
    .slice(0, count)
    .map(({ x, y, color }) => ({
      x: middle + (x - 7.5) * cell,
      y: feet + (y + 0.5) * cell,
      z: against(cell),
      s: cell * 0.97,
      shade: color,
    }));
  poses.length = count;
  heap(poses, count, top);
  return { poses, parts: [] };
}

/** Builds a figure inside its box, on a ground. `said` is how far under a number
 *  what is written goes. */
export function build(
  figure: Figure,
  count: number,
  box: Box,
  { ground, ink }: { ground: string; ink: string },
  said = 0,
): Built {
  const dim = sink(ink, ground, figure.kind === "blocks" ? 0.91 : 0.7);
  switch (figure.kind) {
    case "me":
      return me(figure.shades, count, box);
    case "digits":
      return digits(figure.text, figure.moon, count, box, said);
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
    case "animal":
      return animal(figure.cells, count, box);
    case "hand": {
      // in the window of the card that fills the box
      const { cells } = figure.stickers[figure.first];
      const size = box.w / CARD.w;
      const feet = box.y + box.h / 2 - STAND.y * size;
      const at = { x: box.x, feet, cell: STAND.cell * size };
      return standing(cells, count, at, box.y - box.h / 2 + 50);
    }
  }
}
