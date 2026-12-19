import { expect, test } from "bun:test";
import {
  around,
  type Box,
  bars,
  bubble,
  deal,
  graph,
  number,
  type Slot,
  tower,
  towers,
  word,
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
  for (const text of ["0", "7", "5.740", "12,775", "540.438"]) {
    const slots = number(text, 353, box);
    inside(slots, box);
    const front = new Set(
      slots.filter((s) => s.z === 0).map((s) => `${s.x},${s.y}`),
    );
    const all = new Set(slots.map((s) => `${s.x},${s.y}`));
    expect(front).toEqual(all);
  }
});

test("every word fits its box, whole, be the box tall or wide", () => {
  const boxes = [box, { x: 0, y: 0, w: 9, h: 14 }, { x: 0, y: 0, w: 30, h: 9 }];
  for (const text of ["UI", "FIX", "ENHANCE", "ABCDEFGHIJ", "KLMNOPQRST", "WM"])
    for (const shape of boxes) {
      const { slots } = word(text, 353, shape);
      inside(slots, shape);
      // every cell has a square at the front, so no letter has holes
      const spots = slots.map((s) => `${s.x},${s.y}`);
      const front = spots.filter((_, i) => slots[i].z === 0);
      expect(new Set(front).size).toBe(new Set(spots).size);
      expect(front.length).toBe(new Set(spots).size);
    }
});

test("a word is said again and again, each time with as many squares", () => {
  const phone: Box = { x: 0, y: 0, w: 342, h: 500 };
  // the squares don't reach for three long ones
  for (const [text, least] of Object.entries({ UI: 3, FIX: 3, ENHANCE: 2 })) {
    const { slots, times } = word(text, 353, phone);
    expect(times).toBeGreaterThanOrEqual(least);
    // the second time starts beside the first one, or a line down
    const second = slots[Math.ceil(353 / times)];
    expect(second.x > slots[0].x || second.y < slots[0].y).toBe(true);
  }
});

test("the winner's bubble has its body in the box, and speaks", () => {
  for (const count of [70, 89, 152, 350]) {
    const slots = bubble(count, box);
    expect(slots).toHaveLength(count);
    const [tail, body] = [slots.slice(0, 3), slots.slice(3)];
    expect(around(body).x).toBeCloseTo(box.x);
    expect(around(body).y).toBeCloseTo(box.y);
    // they go into each other, so only their middles are in it
    const middles = body.map((slot) => ({ ...slot, s: 0 }));
    inside(middles, box);
    expect(around(tail).y).toBeLessThan(box.y - around(body).h / 2);
  }
});

test("a streak of any length is a tower that fits its box", () => {
  for (const length of [3, 9, 39, 104, 365]) {
    const slots = tower(length, box);
    expect(slots).toHaveLength(length);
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

test("bars start at the left edge of their boxes", () => {
  const boxes = [0, 2, 4].map((y) => ({ x: 1, y, w: 12, h: 1.5 }));
  bars([116, 80, 3], boxes).forEach((slots, i) => {
    inside(slots, boxes[i]);
    expect(slots[0].x).toBeLessThan(-5 + 0.5);
  });
});
