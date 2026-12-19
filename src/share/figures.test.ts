import { expect, test } from "bun:test";
import { around } from "@/story/shapes";
import { build, type Figure, type Pose } from "./figures";

const COUNT = 353;
const box = { x: 540, y: -1400, w: 900, h: 900 };
const look = { ground: "#8250df", ink: "#ffffff" };
const made = (figure: Figure) => build(figure, COUNT, box, look);
const used = (poses: (Pose | undefined)[]) =>
  poses.filter((pose) => pose !== undefined);

const totals = [300, 900, 1089, 1000, 990, 1010, 250];
const figures: Figure[] = [
  { kind: "giant", day: 0, times: 11 },
  { kind: "tower", first: 100, length: 39, stands: true },
  { kind: "columns", totals, best: 2 },
  { kind: "bubble", shares: [0.2, 0.43, 0.1], best: 1 },
  {
    kind: "cake",
    age: "18",
    shares: [0.43, 0.2],
    colors: ["#3178c6", "#f1e05a"],
  },
  { kind: "bars", totals: [60, 50, 234, 90, 170], best: 2 },
];

test("a figure is made of the days there are, inside its box", () => {
  for (const figure of figures) {
    const { poses } = made(figure);
    expect(poses.length).toBeLessThanOrEqual(COUNT);
    const { x, y, w, h } = around(used(poses));
    expect(x - w / 2).toBeGreaterThanOrEqual(box.x - box.w / 2 - 1);
    expect(x + w / 2).toBeLessThanOrEqual(box.x + box.w / 2 + 1);
    expect(y - h / 2).toBeGreaterThanOrEqual(box.y - box.h / 2 - 1);
    expect(y + h / 2).toBeLessThanOrEqual(box.y + box.h / 2 + 1);
  }
});

test("what is bigger is as much bigger as it was", () => {
  const [big, normal] = used(made(figures[0]).poses);
  expect((big.s / normal.s) ** 2).toBeCloseTo(11);

  const { parts } = made(figures[2]);
  parts.forEach(({ h }, i) => {
    // whole squares: never more than a row away
    const row = parts[2].h / 18;
    expect(Math.abs(h / parts[2].h - totals[i] / 1089)).toBeLessThan(
      (row * 1.5) / parts[2].h,
    );
  });
});

test("a streak that ended leans, and one that goes on doesn't", () => {
  const lean = (stands: boolean) =>
    used(made({ kind: "tower", first: 0, length: 39, stands }).poses).some(
      ({ turn }) => turn,
    );
  expect(lean(true)).toBe(false);
  expect(lean(false)).toBe(true);
});
