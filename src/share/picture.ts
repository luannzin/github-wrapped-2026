import { YEAR } from "@/lib/year";
import { INK, PAPER, sink } from "@/story/colors";
import type { Cell } from "@/story/pets";
import { columnOf, graph, rowOf } from "@/story/shapes";
import type { Stage } from "@/story/stage";
import type { Bit } from "@/story/worlds";
import { type Badge, lid, type Stuck } from "./badge";
import { build, type Figure, type Part, type Pose } from "./figures";
import { CARD, fan } from "./sticker";

/** Every poster there is, in the order of the story: what "4/13" counts. */
const SET = [
  "number",
  "biggest",
  "streak",
  "weekday",
  "languages",
  "age",
  "projects",
  "night",
  "word",
  "feat",
  "pack",
  "pet",
  "card",
] as const;

/** A screen of the story, as somebody would post it. */
export type Card = {
  /** What opens the film is none of the set. */
  id: (typeof SET)[number] | "start";
  /** The big lines, broken by hand with \n. */
  title: string;
  /** The first of those lines only leads to the next, so it is a small one. */
  quiet?: boolean;
  /** The sentence that goes with it. */
  text?: string;
  /** A flat colour and what is written on it, as six-digit hex. */
  ground: string;
  ink: string;
  handle: string;
  /** What the person says when they post it, without the link. */
  post: string;
  /** What the squares build here. Only the card that sums the year up has none:
   *  there each day has its place. */
  figure?: Figure;
  /** Written on the squares: a big line and a small one. */
  face?: [big: string, small: string];
  /** Who each column of the figure is. */
  names?: string[];
  /** The card that sums the year up. */
  sheet?: {
    badges: Badge[];
    pet: Cell[];
    /** Where the animal lives, and the colour of its sky. */
    world: Bit[];
    window: string;
    /** What the five shades of a day look like on it, and each day's. */
    shades: string[];
    levels: number[];
  };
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
const TOP = 258;
const FOOT = 1576;

type Face = { weight: number; leading: number; tracking: number };
export const LOUD: Face = { weight: 900, leading: 0.98, tracking: -0.03 };
export const PLAIN: Face = { weight: 500, leading: 1.26, tracking: -0.01 };
export const BOLD: Face = { weight: 700, leading: 1.2, tracking: -0.015 };

type Pen = CanvasRenderingContext2D;
export type Block = {
  lines: string[];
  size: number;
  face: Face;
  width: number;
  height: number;
};

function use(pen: Pen, { weight, tracking }: Face, size: number) {
  const { fontFamily } = getComputedStyle(document.body);
  // semi-expanded is 112.5%: the width of every big line on the page
  pen.font = `${weight} ${weight === 900 ? "semi-expanded " : ""}${size}px ${fontFamily}`;
  pen.letterSpacing = `${size * tracking}px`;
}

// People post these, so nothing is ever cut with an ellipsis: what is too long
// takes another line, and then a smaller size.

const widest = (pen: Pen, lines: string[]) =>
  Math.max(...lines.map((line) => pen.measureText(line).width));

/** Breaks the lines that don't fit, at their spaces. A word that is too long on
 *  its own breaks at its hyphens, and anywhere if it can be `torn`. */
function wrap(
  pen: Pen,
  lines: string[],
  wide: number,
  torn: boolean,
): string[] {
  const over = (text: string) => pen.measureText(text).width > wide;
  const fill = (pieces: string[], between: string) => {
    const rows = [pieces[0]];
    for (const piece of pieces.slice(1)) {
      const longer = rows[rows.length - 1] + between + piece;
      if (over(longer)) rows.push(piece);
      else rows[rows.length - 1] = longer;
    }
    return rows;
  };
  return lines.flatMap((line) =>
    fill(
      line.split(" ").flatMap((word) => {
        if (!over(word)) return [word];
        const parts = fill(word.split(/(?<=[-_.])/), "");
        return parts.flatMap((part) =>
          torn && over(part) ? fill([...part], "") : [part],
        );
      }),
      " ",
    ),
  );
}

/** The text as big as it goes in this width and this many lines. */
export function set(
  pen: Pen,
  text: string,
  face: Face,
  largest: number,
  most: number,
  wide = WIDE,
  torn = false,
): Block {
  const asked = text.split("\n");
  for (let size = largest; ; size -= 2) {
    use(pen, face, size);
    const last = size <= 24; // smaller than this nobody reads it
    const tear = torn || last;
    let lines = wrap(pen, asked, wide, tear);
    if (!last && (lines.length > most || widest(pen, lines) > wide)) continue;
    // and no word left alone on the last line, nor broken only for that
    const broken = (rows: string[]) => rows.join(" ").length;
    for (let tight = wide; tight > wide / 2; tight -= 20) {
      const even = wrap(pen, asked, tight, tear);
      if (even.length > lines.length || broken(even) > broken(lines)) break;
      if (widest(pen, even) > tight) break;
      lines = even;
    }
    const height = lines.length * size * face.leading;
    return { lines, size, face, width: widest(pen, lines), height };
  }
}

/** A name in the lines that make it biggest in this room. A word is torn only
 *  where whole ones would be too small to read. */
export function fit(
  pen: Pen,
  text: string,
  largest: number,
  wide: number,
  high: number,
) {
  const least = 44 / pen.getTransform().a; // on the page, however big the pen
  const tops = [1, 2, 3, 4, 5].map((most) => ({
    most,
    size: Math.min(largest, high / most / LOUD.leading),
  }));
  let best = set(pen, text, LOUD, tops[0].size, 1, wide);
  for (const torn of [false, true]) {
    if (best.size >= (torn ? least * 0.7 : least)) break;
    for (const { most, size } of tops) {
      const block = set(pen, text, LOUD, size, most, wide, torn);
      if (block.height <= high && block.size > best.size) best = block;
    }
  }
  return best;
}

export function write(
  pen: Pen,
  { lines, size, face }: Block,
  x: number,
  y: number,
  align: CanvasTextAlign = "left",
) {
  use(pen, face, size);
  pen.textAlign = align;
  const drop = size * (face.leading / 2 + 0.36); // half a capital's height
  lines.forEach((line, i) => {
    pen.fillText(line, x, y + i * size * face.leading + drop);
  });
  pen.textAlign = "left";
}

/** What is really drawn of a line this big, from its baseline. */
function inked(pen: Pen, line: string, size: number) {
  use(pen, LOUD, size);
  const drawn = pen.measureText(line);
  return {
    left: drawn.actualBoundingBoxLeft,
    wide: drawn.actualBoundingBoxLeft + drawn.actualBoundingBoxRight,
    up: drawn.actualBoundingBoxAscent,
    down: drawn.actualBoundingBoxDescent,
  };
}

const QUIET = 96;

/** The title, every line of it from edge to edge, so the short word is the loud
 *  one, and all of them no taller than `high`. */
function lockup(
  pen: Pen,
  { title, quiet }: Card,
  wide: number,
  high: number,
  largest = 400,
) {
  const lines = title.split("\n");
  const fits = lines.map((line) => (wide * 100) / inked(pen, line, 100).wide);
  for (let most = largest; ; most -= 6) {
    let base = 0;
    let tail = 0;
    const set = lines.map((line, i) => {
      const size = Math.min(most, fits[i], quiet && !i ? QUIET : most);
      const { up, down, left } = inked(pen, line, size);
      // Baselines set the rhythm, and a tail only pushes when it would touch
      const apart = Math.max(30, tail + 10);
      base = i ? base + apart + up : up;
      tail = down;
      // the air a big letter has at its side would put it out of line
      return { line, size, base, x: LEFT + left };
    });
    const height = base + Math.max(16, tail);
    if (height > high && most > 60) continue;
    return {
      height,
      draw(y: number) {
        for (const { line, size, base, x } of set) {
          use(pen, LOUD, size);
          pen.fillText(line, x, y + base);
        }
      },
    };
  }
}

/** The address with its handle selected, the way one is about to be typed over.
 *  In two lines where one would be too small, or where the handle is to be `big`:
 *  then it is from edge to edge, in as many lines as that takes. */
function address(
  pen: Pen,
  { handle, ink, ground }: Card,
  wide = WIDE,
  big = false,
) {
  const host = `${window.location.host}/`;
  const whole = set(pen, host + handle, BOLD, 46, 1, wide - 14);
  const split = big || whole.size < 38;
  const first = split ? set(pen, host, BOLD, 46, 1, wide) : whole;
  const typed = big
    ? fit(pen, handle, 260, wide - 60, 420)
    : split
      ? set(pen, handle, BOLD, 46, 1, wide - 24)
      : whole;
  const lines = split ? typed.lines : [handle];
  const { size, face } = typed;
  const row = size * (big ? 1.2 : 1.42);
  const over = split ? first.size * 1.4 : 0;
  return {
    height: over + lines.length * row,
    draw(top: number) {
      const drop = (size: number, tall: number) => tall / 2 + size * 0.35;
      pen.fillStyle = ink;
      use(pen, BOLD, first.size);
      const start = split ? size * 0.1 : pen.measureText(host).width;
      pen.fillText(host, LEFT, top + drop(first.size, split ? over : row));
      use(pen, face, size);
      const x = LEFT + start + (split ? 0 : size * 0.14);
      const pad = size * 0.1;
      lines.forEach((line, i) => {
        const y = top + over + i * row;
        const long = pen.measureText(line).width;
        pen.fillStyle = ink;
        pen.fillRect(x - pad, y, long + pad * 2, row);
        if (i === lines.length - 1)
          // one pixel over the other, or the light comes through between them
          pen.fillRect(
            x + long + pad - 1,
            y - pad,
            big ? 13 : 6,
            row + pad * 2,
          );
        pen.fillStyle = ground;
        pen.fillText(line, x, y + drop(size, row));
      });
      pen.fillStyle = ink;
    },
  };
}

/** What is on top of every poster: where it comes from, its number in the set
 *  and the address that makes another. Gives back where it ends. */
function head(pen: Pen, card: Card) {
  const what = set(pen, `GitHub ${YEAR}`, PLAIN, 44, 1);
  write(pen, what, LEFT, TOP);
  place(pen, card, TOP);
  const link = address(pen, card, WIDE, card.id === "start");
  link.draw(TOP + what.height + 6);
  return TOP + what.height + 6 + link.height;
}

function place(pen: Pen, { id }: Card, y: number) {
  if (id === "start") return;
  const at = `${SET.indexOf(id) + 1}/${SET.length}`;
  write(pen, set(pen, at, PLAIN, 44, 1), LEFT + WIDE, y, "right");
}

/** Two eyes on a face, or asleep. `glance` is where they look, from -1 to 1. */
export function eyes(
  pen: Pen,
  { x, y, w, turn = 0 }: Part,
  { open = true, glance = [0, 0] }: { open?: boolean; glance?: number[] } = {},
) {
  const s = w * 0.24;
  pen.save();
  pen.translate(x, -y);
  pen.rotate(-turn);
  for (const apart of [-0.22, 0.22]) {
    const [dx, dy] = [w * (apart + glance[0] * 0.1), w * glance[1] * 0.1];
    pen.beginPath();
    if (open) pen.roundRect(dx - s / 2, dy - s / 2, s, s * 1.1, s * 0.16);
    else pen.roundRect(dx - s / 2, dy, s, s * 0.26, s);
    pen.fill();
  }
  pen.restore();
}

/** What goes written on the squares of a figure. */
function caption(pen: Pen, { figure, names, ...card }: Card, parts: Part[]) {
  pen.fillStyle = INK;
  switch (figure?.kind) {
    case "me":
      eyes(pen, parts[0], { glance: [0, -0.5] });
      break;
    case "digits":
      for (const moon of parts) eyes(pen, moon, { glance: [-0.6, -1] });
      break;
    case "tower":
      for (const last of parts) eyes(pen, last);
      break;
    case "columns":
      // the best day is awake and looks where it flies, and the others sleep
      for (const [i, part] of parts.entries()) {
        const { x, w, h } = part;
        pen.fillStyle = i === figure.best ? INK : card.ground;
        if (i === figure.best) {
          eyes(pen, part, { glance: [Math.sign(x - WIDTH / 2) * 0.7, -0.7] });
          continue;
        }
        const top = -part.y - h / 2;
        eyes(pen, { x, y: -top - w * 0.5, w, h: w }, { open: false });
        const name = set(pen, names?.[i] ?? "", LOUD, 60, 1);
        pen.fillStyle = card.ink;
        write(pen, name, x, top - 12 - name.height, "center");
      }
      break;
    case "blocks":
      pen.fillStyle = card.ground;
      pen.save();
      pen.textAlign = "center";
      for (const { x, y, w, turn = 0, letter = "" } of parts) {
        const { up } = inked(pen, "H", w * 0.86);
        pen.setTransform(1, 0, 0, 1, x, -y);
        pen.rotate(-turn);
        pen.fillText(letter, 0, up / 2);
      }
      pen.restore();
      break;
    case "duo":
      eyes(pen, parts[0], { glance: [0.8, 0] });
      eyes(pen, parts[1], { glance: [-0.8, 0] });
      break;
  }

  if (!card.face) return;
  const [face, other] = parts;
  const [big, small] = card.face;
  const spoken = figure?.kind === "bubble";
  // who says it looks up at it
  if (other) eyes(pen, other, spoken ? { glance: [0.7, -0.9] } : {});
  if (spoken) pen.fillStyle = card.ground;
  const about = set(pen, small, BOLD, 60, 3, face.w * 0.76);
  const high = Math.min(420, (face.h * 0.84 - about.height) / LOUD.leading);
  const number = set(pen, big, LOUD, high, 1, face.w * 0.82);
  const tall = number.height + about.height;
  // in the middle of what Instagram leaves in sight
  const over = -face.y - face.h / 2;
  const under = Math.min(over + face.h, FOOT + 50);
  const top = over + (under - over - tall) / 2;
  write(pen, number, face.x, top, "center");
  write(pen, about, face.x, top + number.height, "center");
}

export const blank = (): [HTMLCanvasElement, Pen] => {
  const page = document.createElement("canvas");
  page.width = WIDTH;
  page.height = HEIGHT;
  return [page, page.getContext("2d") as Pen];
};

/** The light the squares are in, on what is behind them. It comes from over the
 *  left shoulder, and never takes contrast from a word: it lightens what is
 *  under dark ink and darkens what is under white. */
function lit(pen: Pen, ink: string, reach = HEIGHT) {
  const light = pen.createRadialGradient(0, 0, 0, 0, 0, reach);
  if (ink === INK) {
    light.addColorStop(0, "#ffffff38");
    light.addColorStop(0.8, "#fff0");
  } else {
    light.addColorStop(0.35, "#0000");
    light.addColorStop(1, "#0000003d");
  }
  pen.fillStyle = light;
  pen.fill();
}

/** The paper of a poster: the last weeks of the year printed on it, a day to a
 *  seventh of its width. */
function paper({ ground, ink }: Card, levels: number[]) {
  const [page, pen] = blank();
  pen.fillStyle = ground;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  const cell = WIDTH / 7;
  levels.forEach((level, day) => {
    const week = columnOf(levels.length - 1) - columnOf(day);
    const y = HEIGHT - (week + 1) * cell;
    if (!level || y < -cell) return;
    pen.fillStyle = sink(ink === INK ? PAPER : INK, ground, 1 - level * 0.035);
    pen.beginPath();
    pen.roundRect(rowOf(day) * cell + 7, y + 7, cell - 14, cell - 14, 18);
    pen.fill();
  });
  pen.beginPath();
  pen.rect(0, 0, WIDTH, HEIGHT);
  lit(pen, ink);
  return page;
}

// ---- the card that sums the year up

const FRAME = 44; // around the window
const WINDOW: Spot = { x: FRAME, y: FRAME, w: WIDTH - FRAME * 2, h: 530 };
const STRIP: Spot = { x: FRAME, y: 1668, w: WIDTH - FRAME * 2, h: 160 };
/** The same place, for a shape: from its middle, with y up. */
const FOOTER = { ...STRIP, x: WIDTH / 2, y: -STRIP.y - STRIP.h / 2 };
/** Between the feet of the animal, and the size of one of its squares: 30 to the
 *  width of the window. */
const STAND = { x: 704, y: WINDOW.y + WINDOW.h, cell: 33 };

/** The light something gives off: this much of a colour, and less the further
 *  from its middle. */
function glow(pen: Pen, { x, y, w, h }: Spot, color: string) {
  const light = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  // 62%, 40%, 10% and none of it
  for (const [at, much] of [
    [0, "9e"],
    [0.25, "66"],
    [0.6, "1a"],
    [1, "00"],
  ] as const)
    light.addColorStop(at, color + much);
  pen.save();
  pen.translate(x + w / 2, y + h / 2);
  pen.scale(w / 2, h / 2);
  pen.fillStyle = light;
  pen.fillRect(-1, -1, 2, 2);
  pen.restore();
}

/** The sky behind the animal: rays from where it is, so that the eye goes there. */
function sky(pen: Pen, color: string) {
  const { x, y, w, h } = WINDOW;
  const [cx, cy] = [STAND.x, STAND.y - STAND.cell * 8];
  const ray = Math.PI / 11;
  pen.save();
  pen.beginPath();
  pen.roundRect(x, y, w, h, 28);
  pen.clip();
  pen.fillStyle = color;
  pen.fillRect(x, y, w, h);
  pen.fillStyle = sink(PAPER, color, 0.72);
  pen.beginPath();
  for (let turn = 0.1; turn < Math.PI * 2; turn += ray * 2) {
    pen.moveTo(cx, cy);
    pen.arc(cx, cy, WIDTH, turn, turn + ray);
  }
  pen.fill();
  const glow = pen.createRadialGradient(cx, cy, 120, cx, cy, 520);
  glow.addColorStop(0, "#ffffff70");
  glow.addColorStop(1, "#fff0");
  pen.fillStyle = glow;
  pen.fillRect(x, y, w, h);
  pen.restore();
}

/** The card in the order it is put together. */
function pages(card: Summary) {
  const [ground, under] = blank();
  const { badges, window, shades } = card.sheet;
  under.fillStyle = card.ground;
  under.fillRect(0, 0, WIDTH, HEIGHT);
  // the year lights it from the foot, and the window from over the title
  glow(under, { x: -360, y: 1340, w: WIDTH + 720, h: 900 }, shades[3]);
  glow(under, { x: 0, y: 110, w: 1400, h: 780 }, window);
  sky(under, window);
  const [words, pen] = blank();
  pen.fillStyle = card.ink;
  const title = lockup(pen, card, WIDE, 200, 198);
  const from = WINDOW.y + WINDOW.h + 34;
  title.draw(from);
  const link = address(pen, card, WIDE - 140);
  link.draw(FOOT - link.height);
  place(pen, card, FOOT - link.height + 4);

  const top = from + title.height + 24;
  const room = { x: 56, y: top, w: 968, h: FOOT - link.height - 34 - top };
  return { ground, words, stickers: lid(badges, room) };
}

/** What the card is made of: a picture for each side, and its stickers apart,
 *  because they are stuck one by one. */
export function print(card: Summary) {
  const { ground, words, stickers } = pages(card);
  (ground.getContext("2d") as Pen).drawImage(words, 0, 0);
  return {
    front: ground,
    back: reverse(card),
    stickers,
    world: card.sheet.world,
    shades: card.sheet.shades,
    window: WINDOW,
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

/** Sticks all of them on a page. */
export function stick(pen: Pen, stickers: Stuck[] = []) {
  for (const { page, spot, turn } of stickers) {
    pen.save();
    pen.translate(spot.x + spot.w / 2, spot.y + spot.h / 2);
    pen.rotate(turn);
    pen.drawImage(page, -spot.w / 2, -spot.h / 2);
    pen.restore();
  }
}

function summary(card: Summary, stage: Stage | null): Layers {
  const { ground, words, stickers } = pages(card);
  if (!stage) {
    const pen = ground.getContext("2d") as Pen;
    const { pet, world, shades, levels } = card.sheet;
    const { x, y, cell } = STAND;
    for (const at of [...world, ...pet]) {
      const side = ("s" in at ? at.s : 1) * cell - 2;
      pen.fillStyle = at.color;
      pen.fillRect(
        x + (at.x - 7.5) * cell - side / 2,
        y - (at.y + 0.5) * cell - side / 2,
        side,
        side,
      );
    }
    graph(levels.length, FOOTER).forEach((day, i) => {
      pen.fillStyle = shades[levels[i]];
      pen.fillRect(day.x - day.s / 2, -day.y - day.s / 2, day.s, day.s);
    });
  }
  return {
    ground,
    over: [words],
    stickers,
  };
}

// ---- every other screen

/** A poster in the order it is put together. */
export type Layers = {
  ground: HTMLCanvasElement;
  /** Where the stage draws each square on it. The last card knows that itself. */
  poses?: (Pose | undefined)[];
  /** What is said, and what is written or drawn on the squares themselves. */
  over: HTMLCanvasElement[];
  /** Over all of that, on the card. */
  stickers?: Stuck[];
};

export function layers(card: Card, stage: Stage | null): Layers {
  if (isSummary(card)) return summary(card, stage);
  const ground = paper(card, stage ? [...stage.levels] : []);
  const [words, pen] = blank();
  pen.fillStyle = card.ink;

  // without a stage there are only words, and the cards, which are printed
  const { figure } =
    stage || card.figure?.kind === "hand" ? card : { figure: undefined };
  const start = head(pen, card) + 44;
  const raise = (made: Figure, from: number, said?: number) => {
    const box = boxOf(made, from, said);
    const { x, y, w, h } = box;
    const middle = { x: x + w / 2, y: -y - h / 2, w, h };
    return { box, ...build(made, stage?.count ?? 0, middle, card, said) };
  };
  // they keep to the side of a tower, and of who stands on a big day, and are
  // quieter where the squares are to be read
  const beside = figure?.kind === "tower";
  const giant = figure?.kind === "giant";
  const loud = lockup(
    pen,
    stage ? card : { ...card, title: spelled(card) },
    beside ? 472 : WIDE,
    !stage && !figure ? 1000 : beside ? 760 : giant ? 360 : 430,
    figure?.kind === "blocks" ? 170 : 400,
  );
  const aside = beside ? 472 : giant ? 560 : WIDE;
  const plain = card.text
    ? set(pen, card.text, PLAIN, 50, beside ? 6 : 3, aside)
    : null;
  const tall = loud.height + (plain ? plain.height + 30 : 0);
  // the words go under a number, because it is what they explain
  const number =
    figure?.kind === "digits" ? raise(figure, start, 64 + tall + 40) : null;
  const top = number?.foot ? 64 - number.foot : start;
  loud.draw(top);
  if (plain) write(pen, plain, LEFT, top + loud.height + 30);

  const built =
    number ?? (figure && raise(figure, beside ? start : top + tall));
  if (figure?.kind === "hand" && built)
    fan(ground.getContext("2d") as Pen, figure, built.box, !stage);
  const [faces, marker] = blank();
  caption(marker, card, built?.parts ?? []);
  return { ground, poses: built?.poses, over: [words, faces] };
}

/** The title of a poster with no squares, and in it what they would have said. */
export function spelled({ title, face, figure }: Card) {
  if (figure?.kind === "digits") return `${figure.text}\n${title}`;
  const built = figure?.kind === "blocks" ? figure.word : face?.join(" ");
  return built ? `${title}\n${built}` : title;
}

/** The room of a figure, from where what is over it ends. `said` is the words
 *  that go under it. */
function boxOf(figure: Figure, from: number, said = 0): Spot {
  const left = HEIGHT - from;
  switch (figure.kind) {
    case "me":
      return { x: 54, y: from + 60, w: WIDTH - 108, h: left - 60 };
    case "animal":
      return { x: 50, y: from + 40, w: WIDTH - 100, h: left - 190 };
    case "giant":
      return { x: 60, y: from, w: WIDTH - 120, h: left + 90 };
    case "tower":
      return { x: 612, y: from + 90, w: 456, h: left - 60 };
    case "columns":
      return { x: 37, y: from + 40, w: 1006, h: left - 40 };
    case "cake":
      return { x: 50, y: from + 50, w: WIDTH - 100, h: left - 50 };
    case "bubble":
      return { x: 50, y: from + 56, w: WIDTH - 100, h: left - 56 };
    case "flag":
      return { x: -40, y: from + 120, w: WIDTH + 80, h: left + 60 };
    case "blocks":
      return { x: LEFT, y: from + 50, w: WIDE, h: left - 50 };
    case "duo":
      return { x: 0, y: from + 50, w: WIDTH, h: left - 50 };
    case "hand": {
      const w = 760;
      return { x: (WIDTH - w) / 2, y: from + 56, w, h: (w * CARD.h) / CARD.w };
    }
    case "digits": {
      // one or two would be lost at the size that four of them take: they get
      // all the room the words leave
      const room = FOOT - from - 10 - said;
      const h = figure.text.length < 3 ? Math.max(440, room) : 440;
      return { x: LEFT, y: from + 10, w: WIDE, h };
    }
  }
}

function poster(card: Card, stage: Stage | null): HTMLCanvasElement {
  const { ground, poses, over, stickers = [] } = layers(card, stage);
  const pen = ground.getContext("2d") as Pen;
  stage?.picture(pen, card.ground, poses);
  for (const layer of over) pen.drawImage(layer, 0, 0);
  stick(pen, stickers);
  free([...over, ...stickers.map(({ page }) => page)]);
  return ground;
}

/** Safari keeps the pixels of a canvas until it gets collected, and past a few
 *  hundred MB of them it gives no more, to any poster: each page is let go of as
 *  soon as it is drawn on another. */
export function free(pages: unknown[]) {
  for (const page of pages)
    if (page instanceof HTMLCanvasElement) page.width = page.height = 0;
}

/** The fonts, for everything a poster says: a canvas doesn't wait for one, it
 *  writes with whatever is there. */
export async function typeset(card: Card) {
  // The typeface alone: its fallback is local("Arial"), which Brave doesn't
  // give out, and one face that fails would fail the poster with it.
  const [face] = getComputedStyle(document.body).fontFamily.split(",");
  const said = JSON.stringify([card, window.location.host, "GitHub/"]);
  await Promise.race([
    Promise.allSettled(
      [900, 700, 500].map((weight) =>
        document.fonts.load(`${weight} 40px ${face}`, said),
      ),
    ),
    // a typeface that never comes leaves the poster to its fallback
    new Promise((done) => setTimeout(done, 3000)),
  ]);
}

/**
 * A 9:16 poster of the screen: its colour, its words and its squares, in the
 * light of the stage. Without a stage (no WebGL) it is made of words.
 */
export async function picture(card: Card, stage: Stage | null): Promise<File> {
  await typeset(card);
  const page = poster(card, stage);
  const blob = await new Promise<Blob | null>((done) =>
    page.toBlob(done, "image/png"),
  );
  free([page]);
  if (!blob) throw new Error("The browser could not draw the picture");
  return named(blob, card);
}

/** One name per poster, so that saving another doesn't land on the first. */
export const named = (blob: Blob, { handle, id }: Card) =>
  new File([blob], `${handle}-2026-${id}.png`, { type: "image/png" });
