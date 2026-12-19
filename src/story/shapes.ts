// Where each little square goes. Pure geometry in stage units: every shape
// fills a box measured from the page, so CSS owns the layout.

export type Box = { x: number; y: number; w: number; h: number }; // x, y: centre
export type Slot = { x: number; y: number; z: number; s: number };

const FIRST_WEEKDAY = 4; // 1 January 2026 was a Thursday
const GAP = 0.18; // of a cell

const DIGITS: Record<string, string> = {
  "0": ".####. ###### ##..## ##..## ##..## ##..## ##..## ##..## ##..## ##..## ###### .####.",
  "1": "..##.. .###.. ####.. ####.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ###### ######",
  "2": ".####. ###### ##..## ....## ....## ...### ..###. .###.. ###... ##.... ###### ######",
  "3": ".####. ###### ##..## ....## ....## ..#### ..#### ....## ....## ##..## ###### .####.",
  "4": "...### ..#### ..#### .##.## .##.## ##..## ##..## ###### ###### ....## ....## ....##",
  "5": "###### ###### ##.... ##.... #####. ###### ....## ....## ....## ##..## ###### .####.",
  "6": ".####. ###### ##..## ##.... #####. ###### ##..## ##..## ##..## ##..## ###### .####.",
  "7": "###### ###### ....## ....## ...### ...##. ..###. ..##.. ..##.. .###.. .##... .##...",
  "8": ".####. ###### ##..## ##..## ###### .####. ###### ##..## ##..## ##..## ###### .####.",
  "9": ".####. ###### ##..## ##..## ##..## ##..## ###### .##### ....## ##..## ###### .####.",
};

export function columnOf(day: number): number {
  return Math.floor((day + FIRST_WEEKDAY) / 7);
}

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
    const row = Math.floor(week / columns) * 8 + ((day + FIRST_WEEKDAY) % 7);
    return {
      x: box.x + ((week % columns) - (columns - 1) / 2) * cell,
      y: box.y + ((rows - 1) / 2 - row) * cell,
      z: 0,
      s: cell * (1 - GAP),
    };
  });
}

/** The digits of a number, read left to right as the year went by. */
export function number(digits: string, count: number, box: Box): Slot[] {
  const cells: { column: number; row: number }[] = [];
  [...digits].forEach((digit, place) => {
    const rows = DIGITS[digit].split(" ");
    for (let c = 0; c < 6; c++)
      for (let r = 0; r < 12; r++)
        if (rows[r][c] === "#") cells.push({ column: place * 7 + c, row: r });
  });
  const columns = digits.length * 7 - 1;
  const cell = Math.min(box.w / columns, box.h / 12);
  // ponytail: before mid-year there are fewer days than cells and the number
  // has holes. The story opens in December.
  return Array.from({ length: count }, (_, i) => {
    const spot = Math.floor((i * cells.length) / count);
    const before = Math.ceil((spot * count) / cells.length);
    const at = cells[spot];
    return {
      x: box.x + (at.column - (columns - 1) / 2) * cell,
      y: box.y + (5.5 - at.row) * cell,
      z: -(i - before) * cell,
      s: cell * 0.98,
    };
  });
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

const DEEP = 2;

/** One tower per box, built from its floor up. The tallest one fills its box. */
export function towers(parts: number[], boxes: Box[]): Slot[][] {
  const [wide, cell] = [3, 4, 5, 6, 7]
    .map((wide) => {
      const floors = Math.ceil(Math.max(...parts) / (wide * DEEP));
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
      y: box.y - box.h / 2 + (Math.floor(i / (wide * DEEP)) + 0.5) * cell,
      z: -Math.floor((i % (wide * DEEP)) / wide) * cell,
      s: cell * 0.97,
    }));
  });
}
