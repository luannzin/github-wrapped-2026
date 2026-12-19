import { expect, test } from "bun:test";
import type { Commits } from "./commits";
import { type PetName, petOf } from "./pet";

const year = (dayOf: (day: number) => number) => ({
  days: Array.from({ length: 353 }, (_, day) => dayOf(day)),
});

const read = (hours: Record<number, number>, shares: number[]): Commits => ({
  read: 100,
  of: 100,
  race: shares.map((commits, i) => ({
    repo: `somebody/repo-${i}`,
    language: null,
    color: "#ffffff",
    born: null,
    commits,
    months: [commits],
    habit: { name: "bee", seen: 1 },
  })),
  hours: Array.from({ length: 24 }, (_, hour) => hours[hour] ?? 0),
  peak: null,
  night: null,
  word: null,
  feat: null,
});

// an ordinary working year: five days a week, in the afternoon
const office = year((day) => (day % 7 < 5 ? 4 : 0));
const afternoon = { 14: 60, 16: 40 };

test("the most unusual thing about the year picks the animal", () => {
  const cases: [PetName, ReturnType<typeof petOf>][] = [
    ["owl", petOf(office, read({ 2: 40, 15: 60 }, [50, 40]))],
    ["rooster", petOf(office, read({ 6: 40, 15: 60 }, [50, 40]))],
    ["dog", petOf(office, read(afternoon, [90, 10]))],
    ["octopus", petOf(office, read(afternoon, [15, 14, 13, 12, 11]))],
    [
      "bee",
      petOf(
        year(() => 4),
        null,
      ),
    ],
    [
      "rabbit",
      petOf(
        year((day) => (day === 9 ? 300 : day % 2)),
        null,
      ),
    ],
    ["bee", petOf(office, null)], // nobody "only shows up" five days a week
    [
      "cat",
      petOf(
        year((day) => (day % 2 ? 4 : 0)),
        null,
      ),
    ],
    [
      "turtle",
      petOf(
        year((day) => (day % 9 ? 0 : 1)),
        null,
      ),
    ],
  ];
  for (const [name, pet] of cases) expect(pet?.name).toBe(name);
});

test("a rabbit says in how many days half of its year fit", () => {
  // 900 in three days, 350 in the others
  const leaps = year((day) => (day < 3 ? 300 : 1));
  expect(petOf(leaps, null)).toEqual({ name: "rabbit", seen: 3 });
  const one = year((day) => (day === 9 ? 900 : 1));
  expect(petOf(one, null)?.seen).toBe(2); // "1 days" is said by nobody
});

test("a year with nothing in it is no animal", () => {
  expect(
    petOf(
      year(() => 0),
      null,
    ),
  ).toBeNull();
});
