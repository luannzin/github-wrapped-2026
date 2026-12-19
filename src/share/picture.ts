import { YEAR } from "@/lib/year";
import { INK, NIGHT, shadesOn, sink } from "@/story/colors";
import type { Cell } from "@/story/pets";
import { type Box, graph } from "@/story/shapes";
import type { Stage } from "@/story/stage";
import { build, type Figure } from "./figures";

/** A screen of the story, as somebody would post it. */
export type Card = {
  /** The big lines, broken by hand with \n. */
  title: string;
  /** The sentence that goes with it. */
  text?: string;
  /** A flat colour and what is written on it, as six-digit hex. */
  ground: string;
  ink: string;
  handle: string;
  /** What the person says when they post it, without the link. */
  post: string;
  /** The words go below the squares: the squares are the number they explain. */
  under?: boolean;
  /** What the squares build here, when it isn't what they are on the screen. */
  figure?: Figure;
  /** Written on the squares: a big line and a small one. */
  face?: [big: string, small: string];
  /** Who each bar or column of the figure is. */
  names?: string[];
  /** The card that sums the year up. */
  sheet?: {
    /** A value and what it is, in two columns. */
    rows: [string, string][];
    pet: Cell[];
    /** The colour behind the animal. */
    window: string;
    /** What the five shades of a day look like on it, and each day's. */
    shades: string[];
    levels: number[];
  };
};

/** What a poster asks of whoever has the squares. */
export type Easel = Pick<Stage, "count" | "levels" | "picture">;
export type Layers = Record<"squares" | "words", HTMLCanvasElement> & {
  under?: HTMLCanvasElement;
};

type Summary = Card & Required<Pick<Card, "sheet">>;
const isSummary = (card: Card): card is Summary => card.sheet !== undefined;

/** A box of the poster, from its top left corner. */
export type Spot = { x: number; y: number; w: number; h: number };

export const WIDTH = 1080;
export const HEIGHT = 1920;

// Instagram and TikTok write over the top 250 pixels, the bottom 340 and the
// last 120 on the right. Squares can go there, words can't.
const LEFT = 84;
const WIDE = WIDTH - LEFT - 120;
const TOP = 256;
const FOOT = 1576;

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
    if (size > 24 && (lines.length > most || widest(pen, lines) > wide)) {
      // A new size is a new font for the browser. The ones that can't fit
      // however the lines break are many, and a tenth of a second.
      const hope = (size * wide * most * 1.03) / widest(pen, asked);
      size -= 2 * Math.max(0, Math.floor((size - Math.max(24, hope)) / 2 - 1));
      continue;
    }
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

/** Every line of the title as wide as the rest, so the short word is the loud
 *  one, and all of them no taller than `high`. The lines stand apart by what is
 *  really drawn: the tail of a big letter would cross the small line under it. */
function lockup(pen: Pen, title: string, wide: number, high: number) {
  const apart = 24;
  for (let largest = 420; ; largest -= 10) {
    let height = -apart;
    const lines = title.split("\n").map((line) => {
      const { size } = set(pen, line, LOUD, largest, 1, wide);
      const drawn = pen.measureText(line);
      const base = height + apart + drawn.actualBoundingBoxAscent;
      height = base + drawn.actualBoundingBoxDescent;
      // the air a big letter has at its side would put it out of line
      return { line, size, base, x: LEFT + drawn.actualBoundingBoxLeft };
    });
    if (height > high && largest > 60) continue;
    return {
      height,
      draw(y: number) {
        for (const { line, size, base, x } of lines) {
          use(pen, LOUD, size);
          pen.fillText(line, x, y + base);
        }
      },
    };
  }
}

/** The address with its handle selected, the way one is about to be typed over.
 *  In two lines where one would be too small. */
function address(pen: Pen, { handle, ink, ground }: Card, wide = WIDE) {
  const host = `${window.location.host}/`;
  const whole = set(pen, host + handle, BOLD, 56, 1, wide - 12);
  const split = whole.size < 40;
  const first = split ? set(pen, host, BOLD, 52, 1, wide) : whole;
  const typed = split ? set(pen, handle, BOLD, 64, 1, wide - 24) : whole;
  const row = typed.size * 1.5;
  const over = split ? first.size * 1.36 : 0;
  return {
    height: over + row,
    draw(top: number) {
      const drop = (size: number, tall: number) => tall / 2 + size * 0.35;
      pen.fillStyle = ink;
      use(pen, BOLD, first.size);
      const start = split ? typed.size * 0.1 : pen.measureText(host).width;
      pen.fillText(host, LEFT, top + drop(first.size, split ? over : row));
      use(pen, BOLD, typed.size);
      const long = pen.measureText(handle).width;
      const x = LEFT + start + (split ? 0 : typed.size * 0.12);
      const y = top + over;
      const pad = typed.size * 0.08;
      pen.fillRect(x - pad, y, long + pad * 2, row);
      pen.fillRect(x + long + pad, y - pad * 2, 6, row + pad * 4);
      pen.fillStyle = ground;
      pen.fillText(handle, x, y + drop(typed.size, row));
    },
  };
}

/** Two eyes on a face as wide as `w`, with its middle at a point, or asleep. */
function eyes(pen: Pen, x: number, y: number, w: number, open = true) {
  const s = w * 0.24;
  for (const apart of [-0.22, 0.22]) {
    pen.beginPath();
    if (open)
      pen.roundRect(x + w * apart - s / 2, y - s / 2, s, s * 1.1, s * 0.16);
    else pen.roundRect(x + w * apart - s / 2, y, s, s * 0.26, s);
    pen.fill();
  }
}

/** What goes written on the squares of a figure. */
function caption(pen: Pen, { figure, names, ...card }: Card, parts: Box[]) {
  if (figure?.kind === "bars")
    names?.forEach((name, i) => {
      const { x, y, w, h } = parts[i];
      const block = set(pen, name, BOLD, 42, 1, WIDE - 40);
      const top = -y - h / 2 - block.height - 14;
      if (i === figure.best) {
        pen.beginPath();
        const long = widest(pen, block.lines);
        pen.roundRect(LEFT - 20, top - 4, long + 40, block.height + 8, 99);
        pen.fill();
        pen.fillStyle = card.ground;
        eyes(pen, x + w / 2 - h * 0.6, -y, h);
      }
      write(pen, block, LEFT, top);
      pen.fillStyle = card.ink;
    });

  if (figure?.kind === "columns")
    // the best day is awake and the others aren't
    parts.forEach(({ x, y, w, h }, i) => {
      const top = -y - h / 2;
      pen.fillStyle = i === figure.best ? INK : card.ground;
      eyes(pen, x, top + w * 0.5, w, i === figure.best);
      const name = set(pen, names?.[i] ?? "", LOUD, 64, 1);
      pen.fillStyle = card.ink;
      pen.textAlign = "center";
      write(pen, name, x, Math.min(top - 12, FOOT) - name.height);
      pen.textAlign = "left";
    });

  if (!card.face) return;
  const [face, other] = parts;
  const [big, small] = card.face;
  pen.fillStyle = figure?.kind === "bubble" ? card.ground : INK;
  pen.textAlign = "center";
  const number = set(pen, big, LOUD, 340, 1, face.w * 0.82);
  const about = set(pen, small, BOLD, 56, 3, face.w * 0.76);
  const tall = number.height + about.height;
  const top = Math.min(-face.y - tall / 2, FOOT - tall);
  write(pen, number, face.x, top);
  write(pen, about, face.x, top + number.height);
  // a normal day looks up at it
  if (other)
    eyes(pen, other.x - other.w * 0.1, -other.y - other.w * 0.15, other.w);
  pen.textAlign = "left";
}

const blank = (): [HTMLCanvasElement, Pen] => {
  const page = document.createElement("canvas");
  page.width = WIDTH;
  page.height = HEIGHT;
  return [page, page.getContext("2d") as Pen];
};

// ---- the card that sums the year up

const FRAME = 44; // around the window
const WINDOW: Spot = { x: FRAME, y: FRAME, w: WIDTH - FRAME * 2, h: 712 };
const STRIP: Spot = { x: FRAME, y: 1668, w: WIDTH - FRAME * 2, h: 160 };
/** The same place, for a shape: from its middle, with y up. */
const FOOTER = { ...STRIP, x: WIDTH / 2, y: -STRIP.y - STRIP.h / 2 };
const TABLE = 982;
const LINE = 124; // a line of the table: a value over what it is
/** Between the feet of the animal, and the size of one of its squares. */
const STAND = { x: WIDTH / 2, y: WINDOW.y + WINDOW.h, cell: 42 };

/** What the card is made of: a picture for each side, and the lines of its
 *  table apart, because they are stamped one by one. */
export function print(card: Summary) {
  const [front, pen] = blank();
  const { rows, window, shades } = card.sheet;
  pen.fillStyle = card.ground;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  pen.fillStyle = window;
  pen.beginPath();
  pen.roundRect(WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h, 28);
  pen.fill();
  pen.fillStyle = card.ink;
  write(
    pen,
    set(pen, card.title, LOUD, 190, 1),
    LEFT,
    WINDOW.y + WINDOW.h + 26,
  );
  const link = address(pen, card);
  link.draw(FOOT - link.height);

  const [table, ink] = blank();
  ink.fillStyle = card.ink;
  const wide = (WIDE - 36) / 2;
  const lines = rows.map(([value, label], i): Spot => {
    const x = LEFT + (i % 2) * (wide + 36);
    const y = TABLE + Math.floor(i / 2) * LINE;
    const big = set(ink, value, LOUD, 64, 1, wide);
    // a long name is set smaller, and still stands on the same line
    write(ink, big, x, y + 63 - big.height);
    write(ink, set(ink, label, PLAIN, 37, 1, wide), x, y + 58);
    return { x: x - 10, y: y - 6, w: wide + 20, h: LINE - 4 };
  });

  return {
    front,
    back: reverse(card),
    rows: table,
    lines,
    shades,
    strip: STRIP,
    stand: STAND,
  };
}
export type Print = ReturnType<typeof print>;

/** Its back, seen when it spins: the five shades of a day, from the edges in. */
function reverse({ sheet: { shades }, ground }: Summary) {
  const [page, pen] = blank();
  pen.fillStyle = ground;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  const cell = WIDTH / 9;
  for (let i = 0; i < 9 * 16; i++) {
    const [x, y] = [i % 9, Math.floor(i / 9)];
    const ring = Math.min(x, y, 8 - x, 15 - y);
    pen.fillStyle = shades[ring];
    pen.beginPath();
    pen.roundRect(x * cell + 8, y * cell + 8, cell - 16, cell - 16, 18);
    pen.fill();
  }
  return page;
}

function summary(card: Summary, stage: Easel | null): Layers {
  const [squares, pen] = blank();
  const { front, rows } = print(card);
  if (stage) stage.picture(pen, WINDOW, HEIGHT);
  else {
    const { pet, shades, levels } = card.sheet;
    const { x, y, cell } = STAND;
    for (const at of pet) {
      pen.fillStyle = at.color;
      pen.fillRect(
        x + (at.x - 8) * cell,
        y - (at.y + 1) * cell,
        cell - 2,
        cell - 2,
      );
    }
    graph(levels.length, FOOTER).forEach((day, i) => {
      pen.fillStyle = shades[levels[i]];
      pen.fillRect(day.x - day.s / 2, -day.y - day.s / 2, day.s, day.s);
    });
  }
  return { under: front, squares, words: rows };
}

// ---- every other screen

/** What a poster is made of, from the back to the front, over its ground. The
 *  squares carry what is written on them. */
export function layers(card: Card, stage: Easel | null): Layers {
  if (isSummary(card)) return summary(card, stage);
  const [words, pen] = blank();
  pen.fillStyle = card.ink;

  // a tower is as tall as the poster, and the words keep to its side
  const { figure } = card;
  const beside = figure?.kind === "tower";
  const wide = beside ? 452 : WIDE;
  const what = set(pen, `GitHub ${YEAR}`, PLAIN, 44, 1, wide);
  if (beside) write(pen, what, LEFT, TOP);
  else {
    const who = set(pen, `@${card.handle}`, BOLD, 44, 1, 560);
    write(pen, who, LEFT, TOP + (what.height - who.height) / 2);
    pen.textAlign = "right";
    write(pen, what, LEFT + WIDE, TOP);
    pen.textAlign = "left";
  }

  const start = TOP + what.height + 44;
  const loud = lockup(pen, card.title, wide, beside ? 760 : 400);
  const plain = card.text
    ? set(pen, card.text, PLAIN, 50, beside ? 6 : 3, wide)
    : null;
  const link = address(pen, card, wide);
  const said = loud.height + (plain ? plain.height + 34 : 0);
  const below = card.under && stage;
  const top = below ? FOOT - link.height - 48 - said : start;
  loud.draw(top);
  if (plain) write(pen, plain, LEFT, top + loud.height + 34);
  link.draw(top + said + 48);
  const from = top + said + 48 + link.height;

  const [drawn, squares] = blank();
  if (below) {
    const room = { x: LEFT, y: start + 16, w: WIDE, h: top - start - 90 };
    stage.picture(squares, room, HEIGHT);
    // and again, as the days they are, where words can't go
    const shades =
      card.ground === NIGHT
        ? shadesOn(NIGHT)
        : [0.8, 0.5, 0.3, 0.15, 0].map((share) =>
            sink(card.ink, card.ground, share),
          );
    const days = graph(stage.count, FOOTER).map((day, i) => ({
      ...day,
      shade: shades[stage.levels[i]],
    }));
    stage.picture(squares, STRIP, HEIGHT, days);
  } else if (stage && figure) {
    const box = boxOf(figure, from);
    const { x, y, w, h } = box;
    const built = build(
      figure,
      stage.count,
      { x: x + w / 2, y: -y - h / 2, w, h },
      card,
    );
    stage.picture(squares, box, y + h + 10, built.poses);
    squares.fillStyle = card.ink;
    caption(squares, card, built.parts);
  } else if (stage) {
    // it stands at the foot of the poster, as big as it goes
    const room = { x: 30, y: from + 50, w: WIDTH - 60, h: HEIGHT - from - 110 };
    stage.picture(squares, room, HEIGHT - 150);
  }

  return { squares: drawn, words };
}

/** The room of a figure under the words, which end at `from`. What has words on
 *  it stops where Instagram starts to write. */
function boxOf({ kind }: Figure, from: number): Spot {
  switch (kind) {
    case "tower":
      return { x: 610, y: 120, w: 400, h: HEIGHT - 120 };
    case "columns":
      return { x: 37, y: from + 140, w: 970, h: HEIGHT - from - 140 };
    case "cake":
      return { x: 50, y: from + 50, w: WIDTH - 100, h: HEIGHT - from - 50 };
    case "bars":
      return { x: LEFT, y: from + 70, w: WIDE + 60, h: FOOT + 50 - from };
    case "bubble":
      return { x: 50, y: from + 56, w: WIDTH - 100, h: FOOT + 40 - from };
    case "giant":
      return { x: LEFT, y: from + 56, w: WIDTH - 114, h: HEIGHT - from - 96 };
  }
}

/** A canvas doesn't wait for a font: it writes with whatever is there. */
export function typeset(card: Card) {
  const { fontFamily } = getComputedStyle(document.body);
  const said = `${card.title}${card.text ?? ""}${card.face ?? ""}${card.sheet?.rows ?? ""}${card.names ?? ""}@${card.handle}`;
  return Promise.all(
    [900, 700, 500].map((weight) =>
      document.fonts.load(`${weight} 40px ${fontFamily}`, said),
    ),
  );
}

/**
 * A 9:16 poster of the screen: its colour, its words and its squares, in the
 * light of the stage. Without a stage (no WebGL) it is made of words.
 */
export async function picture(card: Card, stage: Stage | null): Promise<File> {
  await typeset(card);
  const [page, pen] = blank();
  pen.fillStyle = card.ground;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  const { under, squares, words } = layers(card, stage);
  for (const layer of [under, squares, words])
    if (layer) pen.drawImage(layer, 0, 0);
  const blob = await new Promise<Blob | null>((done) =>
    page.toBlob(done, "image/png"),
  );
  if (!blob) throw new Error("The browser could not draw the picture");
  return new File([blob], `${card.handle}-2026.png`, { type: "image/png" });
}
