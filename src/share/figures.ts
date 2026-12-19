// What the squares build on a poster when it isn't what they are on the screen:
// the tower has already fallen there, or a chart says less than a face. Pure
// geometry in the poster's pixels, with y up, so it goes negative.

import { sink } from "@/story/colors";
import {
  around,
  type Box,
  bars,
  deal,
  number,
  rowOf,
  type Slot,
  bubble as speech,
  towers,
  tower as upright,
} from "@/story/shapes";

export type Figure =
  /** The biggest day beside a normal one, as much bigger as it was busier. */
  | { kind: "giant"; day: number; times: number }
  /** The days of a streak, about to fall if it ended. */
  | { kind: "tower"; first: number; length: number; stands: boolean }
  /** A column per weekday, Sunday first. */
  | { kind: "columns"; totals: number[]; best: number }
  /** A speech bubble made of the number 1 language's share of the year. */
  | { kind: "bubble"; shares: number[]; best: number }
  /** A birthday cake: a layer per language and the age on top. */
  | { kind: "cake"; age: string; shares: number[]; colors: string[] }
  /** A bar per project, each with room for its name above. */
  | { kind: "bars"; totals: number[]; best: number };

/** Where a day goes, how much it leans and what it wears, when that isn't what
 *  it wears on the screen. */
export type Pose = Slot & { turn?: number; shade?: string };

type Built = {
  /** By day. The ones left out stay in the pile. */
  poses: (Pose | undefined)[];
  /** What words or a face go on, in the order of the figure. */
  parts: Box[];
};

const FLAME = "#ffb62e";
const CREAM = "#ffffff";
const DEEP = 280; // almost at the wall behind

const order = (count: number) => Array.from({ length: count }, (_, i) => i);

function giant(day: number, times: number, count: number, box: Box): Built {
  const shrunk = 1 / Math.sqrt(times);
  const big = Math.min(box.h, (box.w - 56) / (1 + shrunk));
  const floor = box.y - box.h / 2;
  const left = box.x - box.w / 2;
  const small = big * shrunk;
  const pair: Pose[] = [
    { x: left + big / 2, y: floor + big / 2, z: 0, s: big },
    {
      x: left + big + 56 + small / 2,
      y: floor + small / 2,
      z: 0,
      s: small,
      shade: CREAM,
    },
  ];
  const poses: Built["poses"] = Array(count);
  poses[day] = pair[0];
  poses[day ? day - 1 : 1] = pair[1];
  return { poses, parts: pair.map((slot) => around([slot])) };
}

function tower(
  first: number,
  length: number,
  stands: boolean,
  count: number,
  box: Box,
): Built {
  const poses: Built["poses"] = Array(count);
  const straight = upright(length, box);
  if (stands) {
    straight.forEach((slot, i) => {
      poses[first + i] = slot;
    });
    return { poses, parts: [] };
  }
  // each floor leans a little more than the one under it, and the last ones
  // are already coming off
  const floors = [...new Set(straight.map(({ y }) => y))];
  const cell = straight[0].s / 0.97;
  let [x, y] = [box.x, box.y - box.h / 2];
  floors.forEach((floor, f) => {
    const high = (f + 1) / floors.length;
    const turn = 0.46 * high ** 1.7;
    const loose = Math.max(0, high - 0.72) * cell * 1.3;
    const step = cell + loose;
    x += Math.sin(turn) * (f ? step : step / 2);
    y += Math.cos(turn) * (f ? step : step / 2);
    straight.forEach((slot, i) => {
      if (slot.y !== floor) return;
      const aside = (slot.x - box.x) * (1 + loose / cell / 2);
      poses[first + i] = {
        ...slot,
        x: x + Math.cos(turn) * aside,
        y: y - Math.sin(turn) * aside,
        turn: -turn - loose * 0.0022 * ((i % 3) - 1),
      };
    });
  });
  return { poses, parts: [] };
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
  const parts = groups.map((group, weekday) =>
    Math.max(1, Math.round((group.length * totals[weekday]) / totals[best])),
  );
  const lane = box.w / totals.length;
  const boxes = totals.map((_, weekday) => ({
    ...box,
    x: box.x + (weekday - 3) * lane,
    w: lane * 0.97,
  }));
  const built = towers(parts, boxes, 1);
  const poses: Built["poses"] = Array(count);
  built.forEach((slots, weekday) => {
    slots.forEach((slot, i) => {
      poses[groups[weekday][i]] =
        weekday === best ? slot : { ...slot, shade: dim };
    });
  });
  return { poses, parts: built.map(around) };
}

function bubble(
  shares: number[],
  best: number,
  count: number,
  box: Box,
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
  }));
  const poses: Built["poses"] = Array(count);
  placed.forEach((slot, i) => {
    poses[first + i] = slot;
  });
  return { poses, parts: [around(placed.slice(3))] };
}

function cake(
  age: string,
  shares: number[],
  colors: string[],
  count: number,
  box: Box,
): Built {
  const cell = Math.min(box.w / 20, box.h / 25);
  const floor = box.y - box.h / 2;
  const digits = age.length * 7 - 1;
  const candles = Math.round(count * 0.36);
  const poses: Pose[] = [];
  const body = count - candles - age.length * 3;
  const wide = 20;
  const high = Math.floor(body / wide);
  const layers = deal(shares, (high - 1) * wide);
  const bands = layers.flatMap((layer, i) =>
    Array<string>(layer).fill(colors[i]),
  );
  for (let i = 0; i < high * wide; i++) {
    const [x, y] = [i % wide, Math.floor(i / wide)];
    // the cream on top runs down here and there
    const cream = y === high - 1 || (y === high - 2 && (x * 7) % 5 < 2);
    poses.push({
      x: box.x + (x - (wide - 1) / 2) * cell,
      y: floor + (y + 0.5) * cell,
      z: 0,
      s: cell * 0.97,
      shade: cream ? CREAM : bands[i],
    });
  }
  const size = cell * 0.82;
  const top = floor + high * cell;
  const spot = {
    x: box.x,
    y: top + size * 6,
    w: digits * size,
    h: size * 12,
  };
  for (const slot of number(age, candles, spot))
    poses.push({ ...slot, shade: CREAM });
  [...age].forEach((_, digit) => {
    const x = box.x + (digit * 7 + 3 - digits / 2) * size;
    for (const [up, s] of [
      [1.1, 1.5],
      [2.3, 0.9],
    ])
      poses.push({
        x,
        y: top + size * (12 + up),
        z: -size,
        s: size * s,
        turn: Math.PI / 4,
        shade: FLAME,
      });
  });
  return { poses, parts: [] };
}

function race(
  totals: number[],
  best: number,
  count: number,
  box: Box,
  dim: string,
): Built {
  const parts = deal(totals, count);
  const lane = box.h / totals.length;
  const built = bars(
    parts,
    totals.map((_, i) => ({
      ...box,
      y: box.y + box.h / 2 - (i + 0.72) * lane, // under its name
      h: lane * 0.44,
    })),
  );
  const poses = built.flatMap((bar, i) =>
    bar.map(
      (slot): Pose => ({
        ...slot,
        z: -DEEP, // or the shadow of one lies on the name of the next
        shade: i === best ? undefined : dim,
      }),
    ),
  );
  return { poses, parts: built.map(around) };
}

/** Builds a figure inside its box, on a ground. */
export function build(
  figure: Figure,
  count: number,
  box: Box,
  { ground, ink }: { ground: string; ink: string },
): Built {
  const dim = sink(ink, ground, 0.62);
  switch (figure.kind) {
    case "giant":
      return giant(figure.day, figure.times, count, box);
    case "tower":
      return tower(figure.first, figure.length, figure.stands, count, box);
    case "columns":
      return columns(figure.totals, figure.best, count, box, dim);
    case "bubble":
      return bubble(figure.shares, figure.best, count, box);
    case "cake":
      return cake(figure.age, figure.shares, figure.colors, count, box);
    case "bars":
      return race(figure.totals, figure.best, count, box, dim);
  }
}
