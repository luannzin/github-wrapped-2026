import { YEAR } from "@/lib/year";
import type { Cell } from "@/story/pets";
import type { Stage } from "@/story/stage";

/** A screen of the story, as somebody would post it. */
export type Card = {
  /** The big line. \n breaks it by hand. */
  title: string;
  /** The sentence that goes with it. */
  text?: string;
  /** The scene's flat colour and what is written on it, as six-digit hex. */
  ground: string;
  ink: string;
  handle: string;
  /** What the person says when they post it, without the link. */
  post: string;
  /** The words go below the squares: the squares are the number they explain. */
  under?: boolean;
  /** Written on the squares: a big line and a small one, in the ground's colour
   *  unless it brings another. */
  face?: [big: string, small: string, color?: string];
  /** Who each group of squares is, the best one lit: written under columns, or
   *  over bars that lie down. */
  lanes?: { names: string[]; best: number; down?: boolean };
  /** A value and what it is, in two columns at the foot. */
  rows?: [string, string][];
  /** The animal of the year, beside the title. */
  pet?: Cell[];
};

const WIDTH = 1080;
const HEIGHT = 1920;

// Instagram and TikTok write over the top 250 pixels, the bottom 340 and, down
// the right side, the last 120. Squares can go there, words can't.
const LEFT = 84;
const WIDE = WIDTH - LEFT * 2;
const TOP = 256;
const FOOT = 1576;
const ROW = 88; // the address, from its top to FOOT

type Face = { weight: number; leading: number; tracking: number };
const LOUD: Face = { weight: 900, leading: 0.98, tracking: -0.03 };
const PLAIN: Face = { weight: 500, leading: 1.28, tracking: -0.01 };
const BOLD: Face = { weight: 700, leading: 1.2, tracking: -0.015 };

type Pen = CanvasRenderingContext2D;
type Block = { lines: string[]; size: number; face: Face; height: number };

function use(pen: Pen, { weight, tracking }: Face, size: number) {
  const { fontFamily } = getComputedStyle(document.body);
  // semi-expanded is 112.5%: the width of every big line on the page
  pen.font = `${weight} ${weight === 900 ? "semi-expanded " : ""}${size}px ${fontFamily}`;
  pen.letterSpacing = `${size * tracking}px`;
}

/** Breaks the lines that don't fit, at their spaces. */
function wrap(pen: Pen, lines: string[], wide: number): string[] {
  return lines.flatMap((line) => {
    const rows = [""];
    for (const word of line.split(" ")) {
      const longer = `${rows[rows.length - 1]} ${word}`.trim();
      if (rows[rows.length - 1] && pen.measureText(longer).width > wide)
        rows.push(word);
      else rows[rows.length - 1] = longer;
    }
    return rows;
  });
}

const widest = (pen: Pen, lines: string[]) =>
  Math.max(...lines.map((line) => pen.measureText(line).width));

/** The text as big as it goes in this width and this many lines. */
function set(
  pen: Pen,
  text: string,
  face: Face,
  largest: number,
  most: number,
  wide = WIDE,
): Block {
  const asked = text.split("\n");
  for (let size = largest; ; size -= 2) {
    use(pen, face, size);
    let lines = wrap(pen, asked, wide);
    if (size > 24 && (lines.length > most || widest(pen, lines) > wide))
      continue;
    // and no word left alone on the last line
    for (let tight = wide; tight > wide / 2; tight -= 20) {
      const even = wrap(pen, asked, tight);
      if (even.length > lines.length || widest(pen, even) > tight) break;
      lines = even;
    }
    return { lines, size, face, height: lines.length * size * face.leading };
  }
}

function write(pen: Pen, block: Block, x: number, y: number) {
  const { lines, size, face } = block;
  use(pen, face, size);
  const drop = size * (face.leading / 2 + 0.36); // half a capital's height
  lines.forEach((line, i) => {
    pen.fillText(line, x, y + i * size * face.leading + drop);
  });
}

/** The address with its handle selected, the way one is about to be typed over. */
function address(pen: Pen, { handle, ink, ground }: Card, y: number) {
  const host = `${window.location.host}/`;
  const whole = set(pen, host + handle, BOLD, 56, 1);
  const size = Math.max(whole.size, 40);
  const row = size * 1.5;
  use(pen, BOLD, size);
  const split = whole.size < size; // too long for one line
  const start = pen.measureText(host).width;
  const typed = set(pen, handle, BOLD, size, 1);
  const x = LEFT + (split ? 0 : start + size * 0.12);
  const top = y - row;
  const middle = row / 2 + size * 0.35;
  use(pen, BOLD, size);
  pen.fillStyle = ink;
  pen.fillText(host, LEFT, (split ? top - row : top) + middle);
  use(pen, BOLD, typed.size);
  const long = pen.measureText(handle).width;
  pen.fillRect(x - size * 0.08, top, long + size * 0.16, row);
  pen.fillRect(x + long + size * 0.08, top - size * 0.16, 6, row + size * 0.32);
  pen.fillStyle = ground;
  pen.fillText(handle, x, top + middle);
}

/** The names the stage left room for, when it split the room between lanes. */
function label(pen: Pen, card: Card, room: DOMRect, shape: DOMRect) {
  if (!card.lanes) return;
  const { names, best, down } = card.lanes;
  const part = (down ? room.height : room.width) / names.length;
  names.forEach((name, i) => {
    const block = set(pen, name, BOLD, down ? 38 : 46, 1);
    const long = widest(pen, block.lines);
    const y = down
      ? shape.y + i * part - block.height - 8
      : shape.y + shape.height + 24;
    const x = down ? LEFT : room.x + (i + 0.5) * part - long / 2;
    if (i === best) {
      const aside = Math.max(down ? 18 : 0, (block.height - long) / 2 + 4);
      pen.beginPath();
      pen.roundRect(x - aside, y, long + aside * 2, block.height, 99);
      pen.fill();
      pen.fillStyle = card.ground;
    }
    write(pen, block, x, y);
    pen.fillStyle = card.ink;
  });
}

const LINE = 116; // a line of the table: a value over what it is

function table(pen: Pen, rows: [string, string][], y: number) {
  const wide = (WIDE - 36) / 2;
  rows.forEach(([value, label], i) => {
    const x = LEFT + (i % 2) * (wide + 36);
    const top = y + Math.floor(i / 2) * LINE;
    const big = set(pen, value, LOUD, 64, 1, wide);
    // a long name is set smaller, and still stands on the same line
    write(pen, big, x, top + 63 - big.height);
    write(pen, set(pen, label, PLAIN, 33, 1, wide), x, top + 61);
  });
}

/** Stands on `foot`, against the right edge. */
function portrait(pen: Pen, cells: Cell[], foot: number, tall: number) {
  const cell = tall / (Math.max(...cells.map(({ y }) => y)) + 1);
  for (const { x, y, color } of cells) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.roundRect(
      WIDTH - LEFT - (16 - x) * cell,
      foot - (y + 1) * cell,
      cell - 1.5,
      cell - 1.5,
      cell * 0.16,
    );
    pen.fill();
  }
}

function poster(card: Card, stage: Stage | null): HTMLCanvasElement {
  const page = document.createElement("canvas");
  page.width = WIDTH;
  page.height = HEIGHT;
  const pen = page.getContext("2d") as Pen;

  const what = set(pen, `GitHub ${YEAR}`, PLAIN, 44, 1);
  const who = set(pen, `@${card.handle}`, BOLD, 44, 1, 600);
  const hand = card.title.split("\n").length;
  const wide = card.pet ? WIDE / 2 : WIDE; // the animal takes the other half
  const loud = set(pen, card.title, LOUD, 196, Math.max(2, hand), wide);
  const plain = card.text ? set(pen, card.text, PLAIN, 50, 3, 860) : null;
  const words = loud.height + (plain ? plain.height + 28 : 0);

  const rows = card.rows ?? [];
  const start = TOP + what.height + 40;
  // the table, the address and the air over them
  const end = FOOT - ROW - 76 - Math.ceil(rows.length / 2) * LINE;
  const room = card.under
    ? new DOMRect(LEFT, start + 16, WIDE, end - words - start - 76)
    : rows.length
      ? new DOMRect(LEFT, start + words + 44, WIDE, end - words - start - 88)
      : new DOMRect(LEFT, start + words + 64, WIDE, end - words - start - 64);
  if (card.lanes && !card.lanes.down) room.height -= 70; // for the names

  // With nothing but a pile, or no squares at all, the address follows the
  // words and the pile gets what is left
  const shape = stage?.picture(pen, room, FOOT + 64);
  const foot = shape ? FOOT : start + words + 76 + ROW;
  if (!shape) {
    pen.clearRect(0, 0, WIDTH, HEIGHT);
    stage?.picture(pen, room, foot + 64);
  }
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = card.ground;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  pen.globalCompositeOperation = "source-over";

  pen.fillStyle = card.ink;
  write(pen, who, LEFT, TOP + (what.height - who.height) / 2);
  pen.textAlign = "right";
  write(pen, what, WIDTH - LEFT, TOP);
  pen.textAlign = "left";
  const y = card.under && shape ? end - words : start;
  write(pen, loud, LEFT, y);
  if (plain) write(pen, plain, LEFT, y + loud.height + 28);
  table(pen, rows, end);
  address(pen, card, foot);
  if (card.pet) portrait(pen, card.pet, y + loud.height, loud.height);
  pen.fillStyle = card.ink;
  if (shape) label(pen, card, room, shape);

  if (card.face && shape) {
    const [big, small, color = card.ground] = card.face;
    pen.fillStyle = color;
    pen.textAlign = "center";
    const number = set(pen, big, LOUD, 320, 1, shape.width * 0.8);
    const about = set(pen, small, BOLD, 54, 3, shape.width * 0.75);
    const middle = shape.y + (shape.height - number.height - about.height) / 2;
    write(pen, number, WIDTH / 2, middle);
    write(pen, about, WIDTH / 2, middle + number.height);
  }
  return page;
}

/**
 * A 9:16 poster of the screen: its colour, its words and its squares, lit and
 * piled as they are right now. Without a stage (no WebGL) it is made of words.
 */
export async function picture(card: Card, stage: Stage | null): Promise<File> {
  // a canvas doesn't wait for a font: it writes with whatever is there
  const { fontFamily } = getComputedStyle(document.body);
  const said = `${card.title}${card.text ?? ""}${card.face ?? ""}${card.rows ?? ""}${card.lanes?.names ?? ""}@${card.handle}`;
  await Promise.all(
    [900, 700, 500].map((weight) =>
      document.fonts.load(`${weight} 40px ${fontFamily}`, said),
    ),
  );
  const page = poster(card, stage);
  const blob = await new Promise<Blob | null>((done) =>
    page.toBlob(done, "image/png"),
  );
  if (!blob) throw new Error("The browser could not draw the picture");
  return new File([blob], `${card.handle}-2026.png`, { type: "image/png" });
}
