// Where each little square goes. Pure geometry in stage units: every shape
// fills a box measured from the page, so CSS owns the layout.

import { DIGITS, LETTERS } from "./glyphs";

export type Box = { x: number; y: number; w: number; h: number }; // x, y: centre
export type Slot = { x: number; y: number; z: number; s: number };

const FIRST_WEEKDAY = 4; // 1 January 2026 was a Thursday
const GAP = 0.18; // of a cell

export const columnOf = (day: number) => Math.floor((day + FIRST_WEEKDAY) / 7);
/** The weekday, Sunday first. */
export const rowOf = (day: number) => (day + FIRST_WEEKDAY) % 7;

/** The contribution graph: a column per week, a row per weekday. A tall box
 *  breaks the year into bands, like lines of text, to keep the days big. */
export function graph(count: number, box: Box): Slot[] {
  const weeks = columnOf(count - 1) + 1;
  const [columns, rows, cell] = [1, 2, 3, 4]
    .map((bands) => {
      const wide = Math.ceil(weeks / bands);
      const tall = bands * 8 - 1; // seven weekdays and an empty row between bands
      return [wide, tall, Math.min(box.w / wide, box.h / tall)];
    })
    .reduce((best, next) => (next[2] > best[2] * 1.3 ? next : best));
  return Array.from({ length: count }, (_, day) => {
    const week = columnOf(day);
    const row = Math.floor(week / columns) * 8 + rowOf(day);
    return {
      x: box.x + ((week % columns) - (columns - 1) / 2) * cell,
      y: box.y + ((rows - 1) / 2 - row) * cell,
      z: 0,
      s: cell * (1 - GAP),
    };
  });
}

type Writing = { cells: { x: number; y: number }[]; w: number; h: number };

/** The cells a line lights, from left to right. The letters stretch to `h`. */
function write(line: string, glyphs: Record<string, string>, h: number) {
  const cells: Writing["cells"] = [];
  let x = 0;
  for (const letter of line) {
    const rows = glyphs[letter].split(" ");
    for (let c = 0; c < rows[0].length; c++, x++)
      for (let y = 0; y < h; y++)
        if (rows[Math.floor((y * rows.length) / h)][c] === "#")
          cells.push({ x, y });
    x++; // a column between letters
  }
  return { cells, w: x - 1, h };
}

const cellOf = ({ w, h }: Writing, box: Box) => Math.min(box.w / w, box.h / h);

/** Shares the squares between the cells. More than one to a cell stand in line
 *  behind the first. */
function spell(writing: Writing, count: number, box: Box): Slot[] {
  const { cells, w, h } = writing;
  const cell = cellOf(writing, box);
  // ponytail: before mid-year there are fewer days than cells and the number
  // has holes. The story opens in December.
  return Array.from({ length: count }, (_, i) => {
    const spot = Math.floor((i * cells.length) / count);
    const before = Math.ceil((spot * count) / cells.length);
    const at = cells[spot];
    return {
      x: box.x + (at.x - (w - 1) / 2) * cell,
      y: box.y + ((h - 1) / 2 - at.y) * cell,
      z: -(i - before) * cell,
      s: cell * 0.98,
    };
  });
}

/** The digits of a number, read left to right as the year went by. */
export const number = (digits: string, count: number, box: Box) =>
  spell(write(digits, DIGITS, 12), count, box);

/** A word as big as its box lets it be: its letters stretch to fill a tall one,
 *  and it only breaks in two when one line would be tiny. */
export function word(letters: string, count: number, box: Box): Slot[] {
  const half = Math.ceil(letters.length / 2);
  const ways = Array.from({ length: 22 }, (_, i) => i + 7).flatMap((tall) => {
    const top = write(letters.slice(0, half), LETTERS, tall);
    const rest = write(letters.slice(half), LETTERS, tall);
    const down = tall + 3;
    const broken = {
      cells: [
        ...top.cells,
        ...rest.cells.map(({ x, y }) => ({ x, y: y + down })),
      ],
      w: Math.max(top.w, rest.w),
      h: down + rest.h,
    };
    return [
      { writing: write(letters, LETTERS, tall), worth: 1 },
      { writing: broken, worth: 0.25 },
    ];
  });
  const covered = ({ writing, worth }: (typeof ways)[number]) =>
    writing.cells.length > count
      ? 0
      : cellOf(writing, box) ** 2 * writing.w * writing.h * worth;
  const best = ways.reduce((a, b) => (covered(b) > covered(a) ? b : a));
  return spell(best.writing, count, box);
}

/** Splits `count` squares between the shares, every share getting at least one. */
export function deal(shares: number[], count: number): number[] {
  const sum = shares.reduce((a, b) => a + b, 0);
  const spare = count - shares.length;
  const parts = shares.map((share) => 1 + Math.floor((share / sum) * spare));
  parts[shares.indexOf(Math.max(...shares))] +=
    count - parts.reduce((a, b) => a + b, 0);
  return parts;
}

/** A solid block that stands on the bottom of its box. The squares that don't
 *  complete a row hide at the back. */
export function block(count: number, box: Box): Slot[] {
  const faces = Math.max(1, Math.floor(count / 2));
  const columns = Math.max(1, Math.round(Math.sqrt((faces * box.w) / box.h)));
  const rows = Math.max(1, Math.floor(faces / columns));
  const cell = Math.min(box.w / columns, box.h / rows);
  return Array.from({ length: count }, (_, i) => {
    const spot = i % (columns * rows);
    return {
      x: box.x + ((spot % columns) - (columns - 1) / 2) * cell,
      y: box.y - box.h / 2 + (Math.floor(spot / columns) + 0.5) * cell,
      z: -Math.floor(i / (columns * rows)) * cell,
      s: cell, // no gaps: words are written on it
    };
  });
}

/** A slim tower in the middle of its box, about four times taller than wide. */
export function tower(count: number, box: Box): Slot[] {
  const wide = Math.max(1, Math.floor(Math.sqrt(count / 4)));
  const cell = Math.min(box.w / wide, box.h / Math.ceil(count / wide));
  return Array.from({ length: count }, (_, i) => ({
    x: box.x + ((i % wide) - (wide - 1) / 2) * cell,
    y: box.y - box.h / 2 + (Math.floor(i / wide) + 0.5) * cell,
    z: 0,
    s: cell * 0.97,
  }));
}

/** One tower per box, built from its floor up. The tallest one fills its box. */
export function towers(parts: number[], boxes: Box[], deep = 2): Slot[][] {
  const [wide, cell] = [2, 3, 4, 5, 6, 7]
    .map((wide) => {
      const floors = Math.ceil(Math.max(...parts) / (wide * deep));
      return [
        wide,
        Math.min(...boxes.map((box) => Math.min(box.w / wide, box.h / floors))),
      ];
    })
    .reduce((best, next) => (next[1] > best[1] ? next : best));
  return parts.map((part, tower) => {
    const box = boxes[tower];
    return Array.from({ length: part }, (_, i) => ({
      x: box.x + ((i % wide) - (wide - 1) / 2) * cell,
      y: box.y - box.h / 2 + (Math.floor(i / (wide * deep)) + 0.5) * cell,
      z: -Math.floor((i % (wide * deep)) / wide) * cell,
      s: cell * 0.97,
    }));
  });
}

/** Towers lying down: one bar per box, from its left edge on. A thin one hangs
 *  from the top, next to its name. */
export const bars = (parts: number[], boxes: Box[]) =>
  towers(
    parts,
    boxes.map(({ x, y, w, h }) => ({ x: -y, y: x, w: h, h: w })),
    1,
  ).map((bar) => bar.map((slot) => ({ ...slot, x: slot.y, y: -slot.x })));
