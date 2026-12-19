import { YEAR } from "@/lib/year";
import { INK, inkOn, LAWN, NIGHT, STAR, shadesOn, sink } from "@/story/colors";
import type { Cell } from "@/story/pets";
import { BOLD, LOUD, PLAIN, type Spot, set, write } from "./picture";

// The trading cards of a year: one per project, with the animal it was.

export type Sticker = {
  /** The project, and its main language. */
  name: string;
  language: string | null;
  color: string;
  animal: string;
  /** What it did to be that animal. */
  line: string;
  cells: Cell[];
  /** The colour of the card, and deeper behind the animal. */
  ground: string;
  /** How busy each month was, from 0 to 4, and its letter. */
  months: { level: number; letter: string }[];
  /** The project with most commits gets the golden one. */
  shiny: boolean;
  /** Whose they are, and which one this is. */
  handle: string;
  place: string;
};

/** Five by seven, like the ones people collect. */
export const CARD = { w: 750, h: 1050, round: 46 };
const EDGE = 42;
const WIDE = CARD.w - EDGE * 2;
/** Behind the animal it is all little squares, and the foil lights them up. */
export const GRID = 37;
export const WINDOW: Spot = { x: EDGE, y: 126, w: WIDE, h: GRID * 13 };
/** Between the feet of the animal, and the size of one of its squares. */
export const STAND = { x: CARD.w / 2, y: WINDOW.y + WINDOW.h, cell: 28 };

const blank = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const page = document.createElement("canvas");
  page.width = CARD.w;
  page.height = CARD.h;
  return [page, page.getContext("2d") as CanvasRenderingContext2D];
};

/** Everything on it but the animal, which stands on it in squares. */
export function front(sticker: Sticker) {
  const { ground, months } = sticker;
  const [page, pen] = blank();
  const frame = sticker.shiny ? STAR : ground;
  const ink = inkOn(frame);
  pen.fillStyle = frame;
  pen.fillRect(0, 0, CARD.w, CARD.h);

  const { x: left, y: top, w, h } = WINDOW;
  pen.save();
  pen.beginPath();
  pen.roundRect(left, top, w, h, 24);
  pen.clip();
  pen.fillStyle = sink(ground, INK, 0.62);
  pen.fillRect(left, top, w, h);
  const [cols, rows] = [w / GRID, h / GRID];
  for (let i = 0; i < cols * rows; i++) {
    const [x, y] = [i % cols, Math.floor(i / cols)];
    // a light behind the animal, and a floor under it
    const far = Math.hypot((x + 0.5) / cols - 0.5, (y + 0.5) / rows - 0.42);
    const grain = ((x * 7 + y * 13) % 5) * 0.025;
    const dark = y > rows - 3 ? 0.5 : Math.min(0.5, far * 0.95);
    pen.fillStyle = sink(ground, INK, dark + grain);
    pen.beginPath();
    pen.roundRect(left + x * GRID + 2, top + y * GRID + 2, 33, 33, 7);
    pen.fill();
  }
  pen.restore();

  pen.fillStyle = ink;
  const title = set(pen, sticker.name, LOUD, 74, 1, WIDE);
  write(pen, title, EDGE, (WINDOW.y + 14 - title.height) / 2);

  const under = WINDOW.y + WINDOW.h;
  let room = WIDE;
  if (sticker.language) {
    const said = set(pen, sticker.language, BOLD, 32, 1, 260);
    const long = pen.measureText(sticker.language).width;
    const x = CARD.w - EDGE - long;
    room -= long + 70;
    write(pen, said, x, under + 56);
    pen.beginPath();
    pen.arc(x - 24, under + 56 + said.height / 2, 11, 0, Math.PI * 2);
    pen.fillStyle = sticker.color;
    pen.fill();
    pen.lineWidth = 3;
    pen.strokeStyle = ink; // it can be the colour of the card
    pen.stroke();
    pen.fillStyle = ink;
  }
  const animal = set(pen, sticker.animal, LOUD, 94, 1, room);
  write(pen, animal, EDGE, under + 104 - animal.height);
  write(pen, set(pen, sticker.line, PLAIN, 37, 2, WIDE), EDGE, under + 114);

  const side = 46;
  const step = (WIDE - side) / (months.length - 1);
  pen.textAlign = "center";
  months.forEach(({ level, letter }, i) => {
    const x = EDGE + i * step;
    pen.fillStyle = sink(ink, frame, [0.84, 0.58, 0.38, 0.18, 0][level]);
    pen.beginPath();
    pen.roundRect(x, 850, side, side, 9);
    pen.fill();
    pen.fillStyle = ink;
    write(pen, set(pen, letter, BOLD, 24, 1), x + side / 2, 900);
  });

  const line = 964;
  pen.textAlign = "right";
  write(pen, set(pen, sticker.place, BOLD, 30, 1), CARD.w - EDGE, line);
  pen.textAlign = "left";
  const whose = `@${sticker.handle}, GitHub ${YEAR}`;
  write(pen, set(pen, whose, BOLD, 30, 1, WIDE - 90), EDGE, line);
  return page;
}

/** The same on all of them: the five shades of a day, from the edges in. */
export function back() {
  const [page, pen] = blank();
  pen.fillStyle = NIGHT;
  pen.fillRect(0, 0, CARD.w, CARD.h);
  const cell = CARD.w / 10;
  const shades = [...shadesOn(NIGHT).slice(0, 4), LAWN];
  for (let i = 0; i < 140; i++) {
    const [x, y] = [i % 10, Math.floor(i / 10)];
    pen.fillStyle = shades[Math.min(x, y, 9 - x, 13 - y)];
    pen.beginPath();
    pen.roundRect(x * cell + 7, y * cell + 7, cell - 14, cell - 14, 14);
    pen.fill();
  }
  return page;
}
