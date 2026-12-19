import { FLAME, INK, inkOn, LAWN, PAPER, sink } from "@/story/colors";
import {
  type Block,
  BOLD,
  type Card,
  eyes,
  fit,
  LOUD,
  type Spot,
  set,
  write,
} from "./picture";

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
const AIR = 84;
const TALL = 230;
const EDGE = 11;
const PAD = 30;
const SAFE = 960; // Instagram and TikTok write over what is past it
const LEDGE = 46; // where the top of one is, when somebody sits on it
const UNDER = 30; // what the line below may cover of one
const LAP = 12; // and how far it goes over the one beside it
const MOON = "#fff3b8";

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

/** A piece of a flag as wide as `w`, in the wind. */
function cloth(w: number, from: number, to: number, top: number, foot: number) {
  const shape = new Path2D();
  const steps = 16;
  const edge = (i: number, y: number) => {
    const x = from + ((to - from) * i) / steps;
    shape.lineTo(x, y + Math.sin((x / w) * 6 + 0.6) * 11);
  };
  for (let i = 0; i <= steps; i++) edge(i, top);
  for (let i = steps; i >= 0; i--) edge(i, foot);
  shape.closePath();
  return shape;
}

/** A shape on the sticker, and what is drawn on it. */
type Piece = { shape: Path2D; color: string; more?: () => void };

/** Somebody who sits on a sticker, and may cover what is above it. */
type Head = { from: number; to: number; top: number };

/** What a sticker is cut out of, the body first, where its words begin, the room
 *  its picture takes from them on their right, and what it leaves them from top
 *  to bottom. */
function cut(pen: Pen, { id, color }: Badge, w: number, h: number) {
  const body = new Path2D();
  const pieces: Piece[] = [{ shape: body, color }];
  const heads: Head[] = [];
  const add = (shape: Path2D, color: string, more?: () => void) =>
    pieces.push({ shape, color, more });
  const face = (x: number, y: number, s: number, shade: string, turn = 0) => {
    const half = s * 0.6 + EDGE + 8;
    heads.push({ from: x - half, to: x + half, top: y - half });
    add(square(x, y, s, turn), shade, () => {
      pen.fillStyle = INK;
      eyes(pen, { x, y: -y, w: s, h: s, turn: (-turn * Math.PI) / 180 });
    });
  };
  const right = LAP * 2 + PAD;
  const plain = { pieces, heads, left: PAD, room: right, top: 0, tall: h };
  const seat = { ...plain, top: LEDGE, tall: h - LEDGE };

  switch (id) {
    case "number": {
      // a graph: the year doesn't begin on a Sunday, nor end on a Saturday
      const rows = 5;
      const cols = Math.round((w / h) * rows);
      const [wide, high] = [w / cols, h / rows];
      const days = Array.from({ length: cols * rows - 2 }, (_, i) => ({
        x: Math.floor((i + 1) / rows) * wide,
        y: ((i + 1) % rows) * high,
      }));
      for (const { x, y } of days) body.rect(x, y, wide + 1, high + 1);
      pieces[0].more = () =>
        days.forEach(({ x, y }, i) => {
          pen.fillStyle = sink(INK, color, 0.97 - ((i * 7) % 5) * 0.03);
          pen.fill(square(x + wide / 2, y + high / 2, high * 0.86));
        });
      return { ...plain, left: wide + 16 }; // past the day that isn't there
    }
    case "streak": {
      // three days and the last of them all, up to the top and no further
      const s = (h - 8) / 4.2;
      body.roundRect(0, LEDGE, w, h - LEDGE, 30);
      [0, 1, 2].forEach((floor) => {
        const [x, turn] = [w - 92 + [0, 6, -3][floor], [0, 3, -5][floor]];
        add(square(x, h - 18 - s * (floor + 0.5), s, turn), PAPER);
      });
      face(w - 88, h - 18 - s * 3.6, s * 1.2, PAPER, 11);
      return { ...seat, room: 136 };
    }
    case "projects": {
      const cell = 44;
      const [top, high] = [12, (h - 24) / 5];
      const pole = new Path2D();
      pole.roundRect(-16, -8, 16, h + 40, 8);
      body.addPath(cloth(w, 0, w, top, top + high * 5));
      add(pole, INK);
      for (let i = 0; i < 15; i++) {
        const x = w - cell * (3 - (i % 3));
        const y = top + high * Math.floor(i / 3);
        add(cloth(w, x, x + cell, y, y + high), i % 2 ? PAPER : INK);
      }
      // clear of where the wind brings the cloth down
      return { ...plain, room: cell * 3 + 18, top: 12, tall: h - 12 };
    }
    case "languages": {
      // it is spoken
      const tall = h - 26;
      body.roundRect(0, 0, w, tall, 30);
      add(new Path2D(`M54 ${tall - 6} V${h + 14} L112 ${tall - 6}`), color);
      return { ...plain, tall };
    }
    case "word":
      body.addPath(tape(0, 0, w, h * 0.62));
      add(tape(18, h * 0.62 + 4, w * 0.8, h * 0.36), INK);
      return { ...plain, tall: h * 0.62 };
    case "night":
      body.roundRect(0, LEDGE, w, h - LEDGE, 30);
      pieces[0].more = () => {
        // under the moon, past the words: a star beside a digit reads as a dot of it
        pen.fillStyle = MOON;
        for (let i = 0; i < 6; i++)
          pen.fill(
            square(w - 34 - ((i * 13) % 18), 104 + ((i * 71) % 110), 8, i * 20),
          );
      };
      face(w - 88, LEDGE - 22, 132, MOON, 9);
      pieces.push(...pieces.splice(0, 1)); // it rises from behind
      return { ...seat, room: right + 8 };
    case "feat":
      body.roundRect(0, LEDGE, w, h - LEDGE, 30);
      face(w - 154, LEDGE - 48, 108, PAPER);
      face(w - 62, LEDGE - 31, 72, FLAME);
      return seat;
    default:
      body.roundRect(0, LEDGE, w, h - LEDGE, 30);
      face(w - 92, LEDGE - 46, 104, PAPER);
      return seat;
  }
}

/** How low the words between these two can go, clear of what is stuck over it. */
type Floor = (from: number, to: number) => number;

/** A sticker to fill this spot of the card, stuck a little crooked. Everything on
 *  it is drawn for one `TALL`, and grows with it by `zoom`. */
function stuck(
  badge: Badge,
  spot: Spot,
  zoom: number,
  turn: number,
  floor: Floor,
): Stuck {
  const air = Math.round(AIR * zoom);
  const page = document.createElement("canvas");
  page.width = spot.w + air * 2;
  page.height = spot.h + air * 2;
  const pen = page.getContext("2d") as Pen;
  pen.translate(air, air);
  pen.scale(zoom, zoom);
  const safe = (SAFE - spot.x) / zoom;
  stick(pen, badge, spot.w / zoom, spot.h / zoom, safe, floor);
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

/** Draws it, with no word past `safe` nor under its `floor`. */
function stick(
  pen: Pen,
  badge: Badge,
  w: number,
  h: number,
  safe: number,
  floor: Floor,
) {
  const { id, value, label, color } = badge;
  // a tape is all words, so it is the tape that stays clear
  const whereto = id === "word" ? Math.min(h, floor(0, w * 0.85) + 8) : h;
  const { pieces, left, room, top, tall } = cut(pen, badge, w, whereto);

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

  const wide = Math.min(w - room, safe) - left;
  pen.fillStyle = id === "night" ? LAWN : inkOn(color);
  if (id === "word") {
    const big = fit(pen, value.toUpperCase(), 100, wide, tall - 20);
    write(pen, big, PAD, (tall - big.height) / 2);
    const small = set(pen, label, BOLD, 40, 1, w * 0.8 - 60);
    pen.fillStyle = PAPER;
    return write(pen, small, 18 + PAD, whereto * 0.8 + 4 - small.height / 2);
  }
  type Said = { big: Block; small: Block; from: number };
  const say = (right: number, size = 38): Said => {
    const line = set(pen, label, BOLD, size, 1, wide);
    const small = line.size < 28 ? set(pen, label, BOLD, 34, 2, wide) : line;
    const under = Math.min(top + tall - 8, floor(left, left + small.width));
    const high = Math.min(under - small.height, floor(left, right)) - top;
    const big = fit(pen, value, 170, wide, high);
    // the label gives way to a name that has no room to be bigger than it
    if (big.size < 48 && size > 28) return say(right, 28);
    return { big, small, from: top + (high - big.height) / 2 + 4 };
  };
  // as far as the name goes, and whoever sits on the line below is there
  let right = left;
  let said = say(right);
  while (left + said.big.width > right) {
    right = left + said.big.width;
    said = say(right);
  }
  write(pen, said.big, left, said.from);
  pen.fillStyle = inkOn(color);
  write(pen, said.small, left, said.from + said.big.height);
}

const CROOKED = [-0.06, 0.09, 0.055, -0.08, -0.085, 0.07];

/** A sticker before it has a place: what its picture takes of the width, how long
 *  its words are for each pixel of their size, and the lines they can be in. */
type Want = { badge: Badge; air: number; long: number; rows: number };

function wants(badge: Badge): Want {
  const pen = document.createElement("canvas").getContext("2d") as Pen;
  const { left, room } = cut(pen, badge, TALL * 2, TALL);
  const { id, value, label } = badge;
  const said = id === "word" ? value.toUpperCase() : value;
  const big = set(pen, said, LOUD, 100, 1, Number.POSITIVE_INFINITY);
  const small = set(pen, label, BOLD, 34, 1, Number.POSITIVE_INFINITY);
  return {
    badge,
    air: left + room,
    long: Math.max(big.width, small.width) / 100,
    rows: Math.min(3, value.split(/[-_. ]/).length),
  };
}

/** The stickers in this room, in their order and dealt in the lines that make
 *  their words biggest: a long name gets a line of its own, and three short ones
 *  share another. */
export function lid(badges: Badge[], { x, y, w, h }: Spot): Stuck[] {
  const all = badges.map(wants);
  const share = (at: number) => (at ? 1 : 1.2); // the year's number is on top
  const deals = Array.from({ length: 2 ** (all.length - 1) }, (_, deal) => {
    const lines: Want[][] = [];
    all.forEach((want, i) => {
      if (!i || (deal >> (i - 1)) & 1) lines.push([want]);
      else lines[lines.length - 1].push(want);
    });
    const tall = Math.min(
      300,
      h / lines.reduce((sum, _, at) => sum + share(at), 0),
    );
    const made = lines.map((line, at) => {
      const high = tall * share(at);
      const zoom = Math.max(1, high / TALL);
      const air = line.reduce((sum, { air }) => sum + air, 0) * zoom;
      const long = line.reduce((sum, { long }) => sum + long, 0);
      const size = (w - air) / long; // if nothing but the width held it
      const most = high - (LEDGE + UNDER + 48) * zoom;
      // what it costs to read: twice as small, twice as hard
      const cost = line.reduce((sum, { rows }) => {
        const sizes = Array.from({ length: rows }, (_, i) =>
          Math.min(i ? size * (i + 1) * 0.85 : size, most / (i + 1)),
        );
        return sum + 1 / Math.max(1, ...sizes);
      }, 0);
      return { line, high, zoom, size, most, cost };
    });
    return {
      made,
      cost: made.reduce((sum, { cost }) => sum + cost, 0),
      tall: made.reduce((sum, { high }) => sum + high, 0),
    };
  });
  const best = deals.reduce((a, b) => (b.cost < a.cost ? b : a));

  let top = y + (h - best.tall) / 2;
  const placed = best.made.flatMap(({ line, high, zoom, size, most }, at) => {
    const widths = line.map(({ air, long }) => air * zoom + long * size);
    // one alone is as wide as it needs, and keeps to its side of the card
    if (line.length < 2) {
      const [{ air, long }] = line;
      widths[0] = Math.min(w, Math.max(w * 0.8, air * zoom + long * most));
    }
    let left = at % 2 && line.length < 2 ? x + w - widths[0] : x;
    const stickers = line.map(({ badge }, i) => {
      const spot = {
        x: Math.round(left - LAP),
        y: Math.round(top),
        w: Math.round(widths[i] + LAP * 2),
        h: Math.round(high),
      };
      left += widths[i];
      return { badge, spot, at, zoom };
    });
    top += high;
    return stickers;
  });

  const pen = document.createElement("canvas").getContext("2d") as Pen;
  const heads = placed.flatMap(({ badge, spot, at, zoom }) =>
    cut(pen, badge, spot.w / zoom, spot.h / zoom).heads.map(
      ({ from, to, top }) => ({
        over: at - 1,
        from: spot.x + from * zoom,
        to: spot.x + to * zoom,
        top: spot.y + top * zoom,
      }),
    ),
  );
  return placed.map(({ badge, spot, at, zoom }, i) => {
    const floor: Floor = (from, to) => {
      const below = heads.filter(
        (head) =>
          head.over === at &&
          head.from < spot.x + to * zoom &&
          head.to > spot.x + from * zoom,
      );
      const foot = spot.h - (at < best.made.length - 1 ? UNDER : 0);
      return Math.min(foot, ...below.map(({ top }) => top - spot.y)) / zoom;
    };
    // the wider, the less it can lean without reaching the others
    const turn = CROOKED[i] * Math.min(1, 480 / spot.w);
    return stuck(badge, spot, zoom, turn, floor);
  });
}
