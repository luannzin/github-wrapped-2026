import { expect, test } from "bun:test";
import type { PetName } from "@/lib/pet";
import { FLAT, MOST, stirred, VIEW, worldOf } from "./worlds";

const PETS: PetName[] = [
  "owl",
  "rooster",
  "dog",
  "octopus",
  "bee",
  "rabbit",
  "cat",
  "turtle",
];

test("every world stays in its window, whatever the wind and the card do", () => {
  for (const pet of PETS)
    for (const bit of worldOf(pet)) {
      expect(bit.color).toMatch(/^#[0-9a-f]{6}$/);
      for (const time of [0, 1.3, 7.7, 60])
        for (const lean of [-0.4, 0, 0.4]) {
          const { x, y, s } = stirred(bit, time, lean);
          expect(s).toBeGreaterThanOrEqual(0);
          // a leaf may hang out of the frame, like in a pop-up book
          expect(x).toBeGreaterThan(VIEW.left - 4);
          expect(x).toBeLessThan(VIEW.right + 4);
          expect(y).toBeGreaterThan(-1);
          expect(y).toBeLessThan(VIEW.top + 1);
        }
    }
});

test("the film has room for every world", () => {
  for (const pet of PETS) expect(worldOf(pet).length).toBeLessThanOrEqual(MOST);
});

test("nothing is drawn twice in the same place of the flat part", () => {
  for (const pet of PETS) {
    const ground = worldOf(pet).filter(({ z }) => z <= FLAT);
    const places = new Set(ground.map(({ x, y }) => `${x} ${y}`));
    expect(places.size).toBe(ground.length);
  }
});
