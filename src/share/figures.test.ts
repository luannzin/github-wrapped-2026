import { expect, test } from "bun:test";
import { cellsOf } from "@/story/pets";
import { around } from "@/story/shapes";
import { build, type Figure, type Pose } from "./figures";
import { CARD, type Sticker, WINDOW } from "./sticker";

const COUNT = 353;
const box = { x: 540, y: -1400, w: 900, h: 900 };
const look = { ground: "#8250df", ink: "#ffffff" };
const made = (figure: Figure) => build(figure, COUNT, box, look);
const used = (poses: (Pose | undefined)[]) =>
  poses.filter((pose) => pose !== undefined);
const sides = ({ x, y, w, h }: ReturnType<typeof around>) => ({
  left: x - w / 2,
  right: x + w / 2,
  top: y + h / 2,
  bottom: y - h / 2,
});
const room = sides(box);

const totals = [300, 900, 1089, 1080, 990, 1010, 250];
const contained: Figure[] = [
  { kind: "giant", day: 200, times: 2 },
  ...[3, 39, 93, 104, 353].flatMap((length) =>
    [true, false].map(
      (stands): Figure => ({ kind: "tower", first: 0, length, stands }),
    ),
  ),
  { kind: "columns", totals, best: 2 },
  { kind: "bubble", shares: [0.2, 0.43, 0.1], best: 1 },
];

test("a figure is made of the days there are, inside its box", () => {
  for (const figure of contained) {
    const { poses } = made(figure);
    expect(poses.length).toBeLessThanOrEqual(COUNT);
    const { left, right, top, bottom } = sides(around(used(poses)));
    expect(left).toBeGreaterThanOrEqual(room.left - 1);
    expect(right).toBeLessThanOrEqual(room.right + 1);
    expect(top).toBeLessThanOrEqual(room.top + 1);
    expect(bottom).toBeGreaterThanOrEqual(room.bottom - 1);
  }
});

test("a number is never stretched, and the days left lie at the foot", () => {
  for (const text of ["4", "5.774", "88,888"]) {
    const { poses, foot = 0 } = build(
      { kind: "digits", text },
      COUNT,
      { ...box, y: -600, h: 440 },
      look,
    );
    const digits = used(poses).filter(({ y }) => y > foot);
    const { left, right, top } = sides(around(digits));
    expect(left).toBeCloseTo(room.left, 0);
    expect(right).toBeLessThanOrEqual(room.right + 1);
    expect(top).toBeCloseTo(-380, 0);
    // the drawing of a digit is 12 squares tall
    expect(new Set(digits.map(({ y }) => Math.round(y))).size).toBe(12);
    const rest = used(poses).filter(({ y }) => y <= foot);
    expect(digits.length + rest.length).toBe(COUNT);
    // under the last word there can be
    expect(sides(around(rest)).top).toBeLessThan(-1340);
  }
});

test("one that bleeds never runs out of days", () => {
  for (const figure of [
    { kind: "flag" },
    { kind: "blocks", word: "UI" },
    { kind: "blocks", word: "REFACTORAR" },
    { kind: "duo", size: 0.4, color: "#d97757" },
    { kind: "digits", text: "05:22", moon: 12 },
  ] as Figure[]) {
    const { poses } = made(figure);
    expect(poses.length).toBeLessThanOrEqual(COUNT);
    expect(used(poses).every(({ s }) => s > 0)).toBe(true);
  }
});

test("what is bigger is as much bigger as it was", () => {
  for (const times of [2, 11, 300]) {
    const [big, normal] = made({ kind: "giant", day: 0, times }).parts;
    expect((big.w / normal.w) ** 2).toBeCloseTo(times);
    // the normal one may be on its head, where the words leave it room
    expect(sides(big).top).toBeLessThanOrEqual(room.top + 1);
  }

  const { parts } = made({ kind: "columns", totals, best: 2 });
  const row = parts[2].h / 16;
  parts.forEach(({ h }, i) => {
    // whole rows: never more than one away
    expect(Math.abs(h - (parts[2].h * totals[i]) / 1089)).toBeLessThan(
      row * 1.5,
    );
    // and the one that came close is still seen to lose
    if (i !== 2) expect(h).toBeLessThan(parts[2].h - row / 2);
  });
});

test("the candles are whole, lit and on their cake, at any age", () => {
  for (const age of ["9", "17", "40"]) {
    const colors = ["#3178c6", "#f1e05a"];
    const { poses } = made({ kind: "cake", age, shares: [0.4, 0.2], colors });
    expect(poses.length).toBe(COUNT);
    const inside = used(poses).filter(({ shade }) =>
      colors.includes(`${shade}`),
    );
    const { left, right, bottom } = sides(around(inside));
    expect(left).toBeGreaterThanOrEqual(room.left - 1);
    expect(right).toBeLessThanOrEqual(room.right + 1);
    expect(bottom).toBeGreaterThan(room.bottom);
    expect(new Set(inside.map(({ y }) => Math.round(y))).size).toBe(12);
    expect(sides(around(used(poses))).top).toBeLessThanOrEqual(room.top + 1);
  }
});

test("a streak has all its days, and leans only once it ended", () => {
  for (const length of [3, 13, 39, 100, 353]) {
    const lean = (stands: boolean) => {
      const { poses } = made({ kind: "tower", first: 0, length, stands });
      expect(used(poses).length).toBe(length);
      return used(poses).some(({ turn }) => turn);
    };
    expect(lean(true)).toBe(false);
    expect(lean(false)).toBe(true);
  }
});

test("the animal in front stands in the window of its card", () => {
  const sticker = { cells: cellsOf("cat", "#3178c6") } as Sticker;
  const size = box.w / CARD.w;
  const { poses } = made({ kind: "hand", stickers: [sticker], first: 0 });
  const { left, right, top, bottom } = sides(around(used(poses)));
  expect(left).toBeGreaterThanOrEqual(room.left + WINDOW.x * size);
  expect(right).toBeLessThanOrEqual(room.right - WINDOW.x * size);
  expect(top).toBeLessThanOrEqual(room.top - WINDOW.y * size);
  const floor = room.top - (WINDOW.y + WINDOW.h) * size;
  expect(Math.abs(bottom - floor)).toBeLessThan(2);
});

test("the word is read once, whole, and its last letter is in the box", () => {
  for (const word of ["UI", "FIX", "CORREÇÃO", "REFACTORAR"]) {
    const { poses, parts } = made({ kind: "blocks", word });
    const white = parts.filter((_, i) => poses[i]?.shade === "#ffffff");
    expect(white.map(({ letter }) => letter).join("")).toBe(word);
    for (const { x, w } of white) {
      expect(x - w / 2).toBeGreaterThanOrEqual(room.left - 1);
      expect(x + w / 2).toBeLessThanOrEqual(room.right + 1);
    }
  }
});
