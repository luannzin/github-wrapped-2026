import { expect, test } from "bun:test";
import { BAR, FPS, framesOf, tuneOf, weekAt } from "./tune";

const year = (seed: number) =>
  Array.from({ length: 350 }, (_, day) => (day * day * seed) % 11);

test("a year has one tune, and another year has another", () => {
  expect(tuneOf(year(3), 12, 7)).toEqual(tuneOf(year(3), 12, 7));
  expect(tuneOf(year(3), 12, 7)).not.toEqual(tuneOf(year(5), 12, 7));
});

test("every screen lands on a low hit, and nothing plays outside the film", () => {
  const screens = 9;
  const score = tuneOf(year(3), screens, 7);
  for (let bar = 1; bar < screens; bar++)
    expect(
      score.some(({ at, play }) => play === "boom" && at === (bar * BAR) / FPS),
    ).toBe(true);
  for (const { at } of score) {
    expect(at).toBeGreaterThanOrEqual(0);
    expect(at).toBeLessThan(framesOf(screens) / FPS);
  }
});

test("a year with nothing in it still has a beat", () => {
  const score = tuneOf(Array(350).fill(0), 3, 1);
  expect(score.length).toBeGreaterThan(10);
  expect(score.every(({ level }) => Number.isFinite(level))).toBe(true);
});

test("the weeks go by from the first to the last", () => {
  const frames = Array.from({ length: BAR * 8 }, (_, frame) => frame);
  const weeks = frames.slice(BAR).map((frame) => weekAt(frame, 9, 51));
  expect(weeks[0]).toBe(0);
  expect(weeks.at(-1)).toBeGreaterThan(48);
});
