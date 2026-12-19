import { columnOf, rowOf } from "@/story/shapes";
import type { Note } from "@/story/sound";

// The music of the film is the year. Its hook is the person's week, seven notes
// from Sunday to Saturday, and over it goes a note per beat for each of their
// weeks, in order: the busier, the higher. Pure, so a handle has one tune.

/** Frames. The picture is cut to the beat, so a beat is a whole number of them:
 *  112.5 to the minute. */
export const FPS = 30;
export const BEAT = 16;
export const BAR = BEAT * 4;
/** How long the year takes to fill in, at the start. */
export const FILL = BEAT * 2.5;
/** A bar per screen, and for the card at the end enough to read it. */
const ENDING = 3;

export const framesOf = (screens: number) => (screens - 1 + ENDING) * BAR;

/** Round and round under the notes: the first, the sixth, the second and the
 *  fifth of the scale, in its steps. The card lands on the first. */
const ROOTS = [0, -1, 1, -2];

/** How much each one is against the others, from 0 to 1. Nothing stays at 0, and
 *  those that are alike get the same. */
function ranks(values: number[]) {
  const some = values.filter(Boolean);
  return values.map((value) => {
    if (!value) return 0;
    const under = some.filter((other) => other < value).length;
    const alike = some.filter((other) => other === value).length;
    return (under + alike / 2) / some.length;
  });
}

const sumBy = (days: number[], of: (day: number) => number, size: number) => {
  const sums = Array<number>(size).fill(0);
  days.forEach((count, day) => {
    sums[of(day)] += count;
  });
  return sums;
};

const weeksOf = (days: number[]) => columnOf(days.length - 1) + 1;

/** The week a frame of the film is playing: the first bar runs through all of
 *  them, and then they go by one by one until the card. */
export function weekAt(frame: number, screens: number, weeks: number) {
  const bar = frame / BAR;
  const along =
    bar < 1
      ? (Math.floor(bar * 16) * BEAT) / 4 / FILL
      : (Math.floor(frame / BEAT) - 4) / ((screens - 2) * 4);
  return along >= 1 ? null : Math.floor(along * weeks);
}

/** When the stickers of the card are stuck, in frames from the one it lands on:
 *  two on each beat, and the one the animal says once it is there. */
export const stampsOf = (stickers: number) =>
  Array.from({ length: stickers }, (_, i) =>
    i < stickers - 1 ? BEAT * (1 + i / 2) : BAR + BEAT / 2,
  );

/** The score, in seconds, for a film of this many screens, and of this many
 *  stickers on the last one. */
export function tuneOf(
  days: number[],
  screens: number,
  stickers: number,
): Note[] {
  const weeks = weeksOf(days);
  const busy = ranks(sumBy(days, columnOf, weeks));
  const hook = ranks(sumBy(days, rowOf, 7));
  const score: Note[] = [];
  const add = (
    frame: number,
    play: Note["play"],
    level: number,
    how: Omit<Note, "at" | "play" | "level"> = {},
  ) => score.push({ at: frame / FPS, play, level, ...how });

  // ---- the year fills in, a note every quarter of a beat
  for (let frame = 0; frame < FILL; frame += BEAT / 4) {
    const week = weekAt(frame, screens, weeks) ?? 0;
    const side = (week / weeks) * 2 - 1;
    add(frame, "wood", 0.16, { rate: 1.7, side });
    if (busy[week])
      add(frame, "bar", 0.42, { step: Math.round(busy[week] * 9), side });
  }

  const last = screens - 1;
  const swell = (bar: number) => {
    add(bar * BAR - 10, "wave", 0.5);
    for (const [i, frame] of [12, 8, 4].entries())
      add(bar * BAR - frame, "wood", 0.2 + i * 0.08, { rate: 1.3 + i * 0.3 });
  };
  const groove = (bar: number, root: number, level: number) => {
    const start = bar * BAR;
    add(start, "bar", 0.75 * level, { step: root - 5 });
    add(start + 24, "bar", 0.45 * level, { step: root - 5 });
    add(start + 40, "bar", 0.4 * level, { step: root - 3 });
    for (const frame of [16, 48])
      add(start + frame, "wood", 0.5 * level, { rate: 0.95 });
    for (let eighth = 0; eighth < 8; eighth++) {
      const side = eighth % 2 ? 0.7 : -0.7;
      const frame = start + (eighth * BEAT) / 2;
      if (eighth % 2) add(frame, "wood", 0.14 * level, { rate: 2.3, side });
      // the days they rest are the rests
      const day = hook[eighth % 7];
      if (eighth && day < 0.25) continue;
      add(frame, "bar", (eighth % 2 ? 0.2 : 0.3) * level, {
        step: root + (eighth ? Math.round(day * 5) : 0),
        side: side / 2,
      });
    }
  };

  // ---- a screen per bar
  for (let bar = 1; bar < last; bar++) {
    const start = bar * BAR;
    swell(bar);
    add(start, "boom", 0.95);
    add(start + BEAT * 2, "boom", 0.35, { rate: 1.6 });
    // the squares, as they land
    for (let i = 0; i < 6; i++)
      add(start + 1.5 + i * 1.6, "wood", 0.34 - i * 0.045, {
        rate: 0.8 + ((i * 7) % 5) * 0.14,
        side: ((i * 3) % 5) / 2 - 1,
      });
    groove(bar, ROOTS[(bar - last + ROOTS.length * 99) % ROOTS.length], 1);
    for (let beat = 0; beat < 4; beat++) {
      const frame = start + beat * BEAT;
      const week = weekAt(frame, screens, weeks);
      if (week === null || !busy[week]) continue;
      const step = 5 + Math.round(busy[week] * 6);
      const side = (week / weeks) * 1.6 - 0.8;
      add(frame, "bar", 0.4, { step, side });
      add(frame, "glass", 0.16, { step, side });
      if (busy[week] > 0.75)
        add(frame + BEAT / 2, "bar", 0.26, { step: step - 1, side });
    }
  }

  // ---- and the card
  const start = last * BAR;
  swell(last);
  add(start, "boom", 1.1, { rate: 0.85 });
  for (const step of [-10, -5, 0, 2]) add(start, "bar", 0.6, { step });
  stampsOf(stickers).forEach((frame, line) => {
    add(start + frame, "boom", 0.4, { rate: 1.8 - line * 0.08 });
    add(start + frame, "bar", 0.45, { step: line + 2 });
    add(start + frame, "glass", 0.2, { step: line + 2 });
  });
  swell(last + 1);
  add(start + BAR, "boom", 0.95);
  [0, 2, 4, 5, 7, 9].forEach((step, i) => {
    const side = i / 3 - 0.8;
    add(start + BAR + i * 1.6, "bar", 0.5, { step, side });
    add(start + BAR + i * 1.6, "glass", 0.24, { step, side });
  });
  groove(last + 1, 0, 0.75);
  for (const step of [-10, -5, 0, 4, 7])
    add(start + BAR * 2, "bar", 0.5, { step });
  add(start + BAR * 2, "glass", 0.3, { step: 9 });
  return score;
}
