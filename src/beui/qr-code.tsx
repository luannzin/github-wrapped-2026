"use client";
// From beui.dev/components/motion/qr-code: only the swarm, played once

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { encode } from "uqr";

/** Empty modules kept around the code on every side. */
const QUIET = 2;
/** Gap between the first and the last piece starting, in ms. */
const SPREAD = 600;
/** One piece's own arrival, in ms. */
const PIECE_IN = 500;
const TOTAL = SPREAD + PIECE_IN;
/** Random offset added to each piece's start, in ms, so the order is not mechanical. */
const JITTER = 70;
/** How far a path bows outward, as a share of its length; each piece adds up to BEND_SPREAD more. */
const BEND = 0.14;
const BEND_SPREAD = 0.12;
/** Extra length of a piece at top speed on the longest flight, as a share of its size. Width shrinks to keep its area. */
const STRETCH = 1.3;
/** Share of that stretch an eye takes. */
const EYE_STRETCH = 0.2;
const QUARTER = Math.PI / 2;

/**
 * Each piece moves like a critically damped spring pulled to its cell: it
 * leaves at rest, speeds up, and eases in with no overshoot. The curve is
 * scaled to land exactly at t = 1.
 */
const OMEGA = 7;
const SETTLE_END = 1 - (1 + OMEGA) * Math.exp(-OMEGA);
const settle = (t: number) =>
  (1 - (1 + OMEGA * t) * Math.exp(-OMEGA * t)) / SETTLE_END;
/** Speed of `settle` at t, 0 to 1, peaking at t = 1 / OMEGA. */
const speedAt = (t: number) => OMEGA * t * Math.exp(1 - OMEGA * t);

/** One thing that arrives: a data dot, or a whole finder eye. */
type Piece = {
  eye: boolean;
  /** Top-left corner and side, in px. */
  x: number;
  y: number;
  side: number;
  /** Distance of its centre from the origin, 0 to 1. */
  d: number;
  /** Small per-piece random value, 0 to 1. */
  r: number;
};

function buildLayout(value: string, size: number) {
  const { data, size: n } = encode(value, { ecc: "M", border: 0 });
  const cell = size / (n + QUIET * 2);
  const gap = cell * 0.1;
  const start = QUIET * cell;
  const far = start + (n - 7) * cell;
  const pieces: Piece[] = [];
  const add = (eye: boolean, x: number, y: number, side: number) => {
    const d = Math.hypot(x + side / 2 - size / 2, y + side / 2 - size);
    pieces.push({ eye, x, y, side, d, r: Math.random() });
  };
  for (const [x, y] of [
    [start, start],
    [far, start],
    [start, far],
  ])
    add(true, x, y, cell * 7 - gap);
  data.forEach((row, y) => {
    row.forEach((dark, x) => {
      const eye = (x < 7 && (y < 7 || y >= n - 7)) || (x >= n - 7 && y < 7);
      if (dark && !eye)
        add(false, start + x * cell, start + y * cell, cell - gap);
    });
  });
  const reach = Math.max(...pieces.map((p) => p.d));
  for (const p of pieces) p.d /= reach;
  return { cell, pieces, size };
}

/** A dot, or a finder eye: a rounded ring and a rounded core. */
function drawPiece(
  pen: CanvasRenderingContext2D,
  { eye }: Piece,
  x: number,
  y: number,
  side: number,
  cell: number,
) {
  pen.beginPath();
  if (eye) {
    pen.roundRect(x, y, side, side, cell * 1.4);
    const hole = side - cell * 2;
    pen.roundRect(x + cell, y + cell, hole, hole, cell * 0.6);
    pen.fill("evenodd");
    pen.beginPath();
    const core = side - cell * 4;
    pen.roundRect(x + cell * 2, y + cell * 2, core, core, cell * 0.4);
  } else pen.roundRect(x, y, side, side, side * 0.2);
  pen.fill();
}

function draw(
  pen: CanvasRenderingContext2D,
  { cell, pieces, size }: ReturnType<typeof buildLayout>,
  clock: number,
) {
  pen.clearRect(0, 0, size, size);
  const ox = size / 2;
  const oy = size;
  for (const p of pieces) {
    const t = (clock - p.d * (SPREAD - JITTER) - p.r * JITTER) / PIECE_IN;
    if (t <= 0) continue;
    if (t >= 1) {
      drawPiece(pen, p, p.x, p.y, p.side, cell);
      continue;
    }
    // A curved flight from the bottom centre, bowing away from the centre
    // line so the paths fan out like a fountain instead of crossing.
    const k = settle(t);
    const half = p.side / 2;
    const cx = p.x + half;
    const cy = p.y + half;
    const dx = cx - ox;
    const dy = cy - oy;
    const bend = (BEND + BEND_SPREAD * p.r) * (dx < 0 ? 1 : -1);
    const qx = ox + dx / 2 + dy * bend;
    const qy = oy + dy / 2 - dx * bend;
    const u = 1 - k;
    const x = u * u * ox + 2 * u * k * qx + k * k * cx;
    const y = u * u * oy + 2 * u * k * qy + k * k * cy;
    const angle = Math.atan2(
      u * (qy - oy) + k * (cy - qy),
      u * (qx - ox) + k * (cx - qx),
    );
    const rest = Math.round(angle / QUARTER) * QUARTER;
    // Real speed along the curve, so it stretches most where it moves fastest.
    const along = 1 + STRETCH * speedAt(t) * p.d * (p.eye ? EYE_STRETCH : 1);
    pen.save();
    pen.globalAlpha = Math.min(1, t * 6);
    pen.translate(x, y);
    // Faces its heading in flight and turns square as it settles.
    pen.rotate(rest + (angle - rest) * (1 - k) ** 2);
    pen.scale(along, 1 / along);
    drawPiece(pen, p, -half, -half, p.side, cell);
    pen.restore();
  }
}

/**
 * A QR code that builds itself: its dots and its three eyes fly in from below
 * on curved paths. Dark on white whatever the page looks like, or cameras
 * can't read it.
 */
export function QrCode({
  value,
  size,
  delay = 0,
  className,
}: {
  value: string;
  size: number;
  /** Before the first piece leaves, in ms. */
  delay?: number;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const pen = canvas.current?.getContext("2d");
    if (!pen) return;
    const ratio = window.devicePixelRatio;
    pen.canvas.width = size * ratio;
    pen.canvas.height = size * ratio;
    pen.scale(ratio, ratio);
    pen.fillStyle = "#010804";
    const layout = buildLayout(value, size);
    if (reduce) return draw(pen, layout, TOTAL);
    const start = performance.now() + delay;
    let frame = requestAnimationFrame(function tick(now) {
      draw(pen, layout, now - start);
      if (now - start < TOTAL) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, size, delay, reduce]);

  return (
    <canvas
      ref={canvas}
      aria-hidden // whoever can't see it has the link right above
      className={`bg-white ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
