import { expect, test } from "bun:test";
import {
  type Box,
  block,
  deal,
  graph,
  number,
  type Slot,
  towers,
} from "./shapes";

const box: Box = { x: 1, y: -2, w: 10, h: 8 };

function inside(slots: Slot[], { x, y, w, h }: Box) {
  for (const slot of slots) {
    expect(Math.abs(slot.x - x) + slot.s / 2).toBeLessThanOrEqual(w / 2 + 1e-6);
    expect(Math.abs(slot.y - y) + slot.s / 2).toBeLessThanOrEqual(h / 2 + 1e-6);
  }
}

test("the graph has one square per day and stays in its box", () => {
  const wide = { ...box, h: 2 };
  const slots = graph(353, wide);
  expect(slots).toHaveLength(353);
  inside(slots, wide);
  // 1 January 2026 is a Thursday: fifth row, first column
  expect(slots[0].y).toBeLessThan(wide.y);
  expect(slots[3].x).toBeGreaterThan(slots[0].x);
});

test("a tall box breaks the graph into bands with bigger squares", () => {
  const tall: Box = { x: 0, y: 0, w: 10, h: 12 };
  const slots = graph(353, tall);
  inside(slots, tall);
  expect(slots[0].s).toBeGreaterThan(graph(353, { ...tall, h: 3 })[0].s * 2);
  expect(new Set(slots.map((s) => `${s.x},${s.y}`)).size).toBe(353);
});

test("every number fits its box with all its cells filled", () => {
  for (const text of ["0", "7", "5740", "12775", "540438"]) {
    const slots = number(text, 353, box);
    inside(slots, box);
    const front = new Set(
      slots.filter((s) => s.z === 0).map((s) => `${s.x},${s.y}`),
    );
    const all = new Set(slots.map((s) => `${s.x},${s.y}`));
    expect(front).toEqual(all);
  }
});

test("the winner's block fits its box whatever its size", () => {
  for (const count of [1, 2, 89, 152, 350]) {
    const slots = block(count, box);
    expect(slots).toHaveLength(count);
    inside(slots, box);
  }
});

test("towers share out every square, the biggest on top", () => {
  const parts = deal([0.43, 0.36, 0.16, 0.001], 353);
  expect(parts.reduce((a, b) => a + b)).toBe(353);
  expect(Math.min(...parts)).toBeGreaterThanOrEqual(1);
  expect(parts[0]).toBe(Math.max(...parts));
  const boxes = parts.map((_, i) => ({ x: i * 3, y: 0, w: 2.6, h: 12 }));
  towers(parts, boxes).forEach((slots, i) => {
    inside(slots, boxes[i]);
  });
});
