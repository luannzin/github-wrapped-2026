import { FLAME, INK, inkOn, LAWN, PAPER, sink } from "@/story/colors";
import { BOLD, type Card, eyes, fit, type Spot, set, write } from "./picture";

// The last card is the lid of a laptop, and every fact of the year is a sticker
// on it: cut out along its shape, with the thing its screen was about.

export type Badge = {
  id: Card["id"];
  value: string;
  label: string;
  color: string;
};

/** A sticker, where it goes and how crooked, in radians. */
export type Stuck = { page: HTMLCanvasElement; spot: Spot; turn: number };

type Pen = CanvasRenderingContext2D;

/** Around a sticker, for its white edge, its shadow and what sticks out. */
const AIR = 64;
const TALL = 230;
const EDGE = 11;
const PAD = 30;
const SAFE = 960; // Instagram and TikTok write over what is past it
const GAP = 22;

function square(x: number, y: number, s: number, turn = 0) {
  const [shape, placed] = [new Path2D(), new Path2D()];
  shape.roundRect(-s / 2, -s / 2, s, s, s * 0.14);
  placed.addPath(shape, new DOMMatrix().translate(x, y).rotate(turn));
  return placed;
}

/** The tape of a label maker, torn at both ends. */
function tape(x: number, y: number, w: number, h: number) {
  const teeth = 6;
  const shape = new Path2D();
  const side = (i: number, at: number, out: number) =>
    shape.lineTo(at + (i % 2 ? out : 0), y + (h * i) / teeth);
  shape.moveTo(x, y);
  for (let i = 0; i <= teeth; i++) side(i, x + w, -9);
  for (let i = teeth; i >= 0; i--) side(i, x, 9);
  shape.closePath();
  return shape;
}

/** A shape on the sticker, and what is drawn on it. */
type Piece = { shape: Path2D; color: string; more?: () => void };

/** What a sticker is cut out of, the body first, and the room its picture takes
 *  from the words, on their right. */
function cut(pen: Pen, { id, color }: Badge, w: number, h: number) {
  const body = new Path2D();
  const pieces: Piece[] = [{ shape: body, color }];
  let room = 0;
  const face = (x: number, y: number, s: number, shade: string, turn = 0) =>
    pieces.push({
      shape: square(x, y, s, turn),
      color: shade,
      more() {
        pen.fillStyle = INK;
        eyes(pen, { x, y: -y, w: s, h: s, turn: (-turn * Math.PI) / 180 });
      },
    });
  if (id === "languages" || id === "pet") {
    // they are said: one to the reader, the other by the animal beside it
    const tall = id === "pet" ? h : h - 26;
    body.roundRect(0, 0, w, tall, 30);
    const tail = new Path2D(
      id === "pet"
        ? `M${w - 8} ${h * 0.42} L${w + 42} ${h * 0.72} L${w - 8} ${h * 0.78} Z`
        : `M54 ${tall - 6} L54 ${h + 14} L112 ${tall - 6} Z`,
    );
    pieces.push({ shape: tail, color });
  } else if (id === "word") {
    body.addPath(tape(0, 0, w, h * 0.62));
    const under = tape(18, h * 0.62 + 4, w * 0.8, h * 0.36);
    pieces.push({ shape: under, color: INK });
  } else body.roundRect(0, 0, w, h, 30);

  switch (id) {
    case "number":
      // some weeks of a graph, as faint as on the posters
      pieces[0].more = () => {
        const cell = h / 4;
        for (let i = 0; i < 4 * Math.ceil(w / cell); i++) {
          pen.fillStyle = sink(INK, color, 0.97 - ((i * 7) % 5) * 0.035);
          const [x, y] = [Math.floor(i / 4) * cell, (i % 4) * cell];
          pen.fill(square(x + cell / 2, y + cell / 2, cell * 0.86));
        }
      };
      break;
    case "streak":
      room = 104;
      [0, 1, 2].forEach((floor) => {
        const [x, turn] = [w - 72 + [0, 5, -3][floor], [0, 2, -4][floor]];
        pieces.push({
          shape: square(x, h - 42 - floor * 54, 54, turn),
          color: PAPER,
        });
      });
      face(w - 68, h - 42 - 164, 62, PAPER, 9);
      break;
    case "night":
      room = 146;
      pieces[0].more = () => {
        pen.fillStyle = "#fff3b8";
        for (let i = 0; i < 7; i++)
          pen.fill(square(w - 24 - ((i * 37) % 90), 100 + ((i * 29) % 84), 7));
      };
      face(w - 74, 24, 116, "#fff3b8", 9);
      break;
    case "projects":
      room = 130;
      pieces[0].more = () => {
        const cell = h / 5;
        for (let i = 0; i < 15; i++) {
          const [x, y] = [i % 3, Math.floor(i / 3)];
          pen.fillStyle = (x + y) % 2 ? PAPER : INK;
          pen.fillRect(w - (x + 1) * cell, y * cell, cell + 1, cell + 1);
        }
      };
      break;
    case "feat":
      room = 190;
      face(w - 136, h - 62, 108, PAPER);
      face(w - 44, h - 42, 70, FLAME);
      break;
    case "pet":
    case "languages":
    case "word":
      break;
    default:
      room = 120;
      face(w - 74, h - 66, 104, PAPER);
  }
  return { pieces, room };
}

/** A sticker to fill this spot of the card, stuck a little crooked. Everything on
 *  it is drawn for one `TALL`, and grows with it. */
export function stuck(badge: Badge, spot: Spot, turn: number): Stuck {
  const zoom = Math.max(1, spot.h / TALL);
  const [w, h] = [spot.w / zoom, spot.h / zoom];
  const air = AIR * zoom;
  const page = document.createElement("canvas");
  page.width = spot.w + air * 2;
  page.height = spot.h + air * 2;
  const pen = page.getContext("2d") as Pen;
  pen.scale(zoom, zoom);
  pen.translate(AIR, AIR);
  stick(pen, badge, w, h, (SAFE - spot.x) / zoom);
  return {
    page,
    spot: {
      x: spot.x - air,
      y: spot.y - air,
      w: page.width,
      h: page.height,
    },
    turn,
  };
}

/** Draws it, with no word past `safe`. */
function stick(pen: Pen, badge: Badge, w: number, h: number, safe: number) {
  const { pieces, room } = cut(pen, badge, w, h);

  // the white it is cut with goes around all of it, and casts the shadow
  const whole = new Path2D();
  for (const { shape } of pieces) whole.addPath(shape);
  pen.lineJoin = "round";
  pen.lineWidth = EDGE * 2;
  pen.strokeStyle = PAPER;
  pen.shadowColor = "#0009";
  pen.shadowBlur = 16;
  pen.shadowOffsetY = 7;
  pen.stroke(whole);
  pen.shadowColor = "transparent";
  for (const { shape, color, more } of pieces) {
    pen.fillStyle = color;
    pen.fill(shape);
    if (!more) continue;
    pen.save();
    pen.clip(shape);
    more();
    pen.restore();
  }

  const { id, value, label, color } = badge;
  const wide = Math.min(w - Math.max(PAD, room), safe) - PAD;
  if (id === "word") {
    const big = fit(pen, value.toUpperCase(), 96, wide);
    pen.fillStyle = inkOn(color);
    write(pen, big, PAD, (h * 0.62 - big.height) / 2);
    const small = set(pen, label, BOLD, 40, 1, w * 0.8 - 60);
    pen.fillStyle = PAPER;
    return write(pen, small, 18 + PAD, h * 0.8 + 4 - small.height / 2);
  }
  const tall = id === "languages" ? h - 26 : h;
  const big = fit(pen, value, id === "pet" ? 78 : 124, wide);
  const small = set(pen, label, BOLD, 40, 1, wide);
  const top = (tall - big.height - small.height - 2) / 2;
  pen.fillStyle = id === "night" ? LAWN : inkOn(color);
  write(pen, big, PAD, top);
  pen.fillStyle = inkOn(color);
  write(pen, small, PAD, top + big.height + 2);
}

const CROOKED = [-0.032, 0.026, 0.022, -0.03, -0.024, 0.034];

/** The stickers in this room, two to a line, the longer word with more of it. A
 *  year with little to say says it bigger. */
export function lid(badges: Badge[], { x, y, w, h }: Spot): Stuck[] {
  const each = badges.length > 2 ? 2 : 1;
  const lines = Math.ceil(badges.length / each);
  const tall = Math.round(
    Math.min(each > 1 ? 300 : 400, (h - GAP * (lines - 1)) / lines),
  );
  const over = y + (h - lines * (tall + GAP) + GAP) / 2;
  const weight = ({ id, value }: Badge) =>
    Math.min(10, Math.max(id === "night" ? 8 : 6, value.length + 1)); // the moon
  return badges.map((badge, i) => {
    const line = Math.floor(i / each);
    const pair = badges.slice(line * each, (line + 1) * each);
    const all = pair.reduce((sum, one) => sum + weight(one), 0);
    const room = w - GAP * (pair.length - 1);
    const wide = Math.round((room * weight(badge)) / all);
    const left = i % each ? x + w - wide : x;
    const top = Math.round(over + line * (tall + GAP));
    return stuck(badge, { x: left, y: top, w: wide, h: tall }, CROOKED[i % 6]);
  });
}
