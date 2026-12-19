import { YEAR } from "@/lib/year";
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
  /** Written on the squares in the ground's colour: a big line and a small one. */
  face?: [string, string];
};

export const WIDTH = 1080;
export const HEIGHT = 1920;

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

/**
 * A 9:16 poster of the screen: its colour, its words and its squares, lit and
 * piled as they are right now. Without a stage (no WebGL) it is made of words.
 */
export function poster(card: Card, stage: Stage | null): HTMLCanvasElement {
  const page = document.createElement("canvas");
  page.width = WIDTH;
  page.height = HEIGHT;
  const pen = page.getContext("2d") as Pen;

  const what = set(pen, `GitHub ${YEAR}`, PLAIN, 44, 1);
  const who = set(pen, `@${card.handle}`, BOLD, 44, 1, 600);
  const hand = card.title.split("\n").length;
  const loud = set(pen, card.title, LOUD, 196, Math.max(2, hand));
  const plain = card.text ? set(pen, card.text, PLAIN, 50, 3, 860) : null;
  const words = loud.height + (plain ? plain.height + 28 : 0);

  const start = TOP + what.height + 40;
  const end = FOOT - ROW - 76; // the address and the air over it
  const room = card.under
    ? new DOMRect(LEFT, start + 16, WIDE, end - words - start - 76)
    : new DOMRect(LEFT, start + words + 64, WIDE, end - words - start - 64);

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
  address(pen, card, foot);

  if (card.face && shape) {
    pen.fillStyle = card.ground;
    pen.textAlign = "center";
    const [big, small] = card.face;
    const number = set(pen, big, LOUD, 320, 1, shape.width * 0.8);
    const about = set(pen, small, BOLD, 54, 3, shape.width * 0.75);
    const middle = shape.y + (shape.height - number.height - about.height) / 2;
    write(pen, number, WIDTH / 2, middle);
    write(pen, about, WIDTH / 2, middle + number.height);
  }
  return page;
}

export async function picture(card: Card, stage: Stage | null): Promise<File> {
  // a canvas doesn't wait for a font: it writes with whatever is there
  const { fontFamily } = getComputedStyle(document.body);
  const said = `${card.title}${card.text ?? ""}${card.face ?? ""}@${card.handle}`;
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
