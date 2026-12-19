import { expect, test } from "bun:test";
import { around } from "@/story/shapes";
import { build, type Figure, type Pose } from "./figures";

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

const totals = [300, 900, 1089, 1000, 990, 1010, 250];
const contained: Figure[] = [
  { kind: "digits", text: "4" },
  { kind: "digits", text: "5.774" },
  { kind: "digits", text: "88,888" },
  { kind: "giant", day: 200, times: 2 },
  { kind: "tower", first: 100, length: 39, stands: true },
  { kind: "tower", first: 0, length: 353, stands: true },
  { kind: "tower", first: 0, length: 3, stands: true },
  { kind: "columns", totals, best: 2 },
  { kind: "bubble", shares: [0.2, 0.43, 0.1], best: 1 },
  {
    kind: "cake",
    age: "18",
    shares: [0.43, 0.2],
    colors: ["#3178c6", "#f1e05a"],
  },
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
  });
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
