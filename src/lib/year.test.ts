import { expect, test } from "bun:test";
import {
  biggestDayOf,
  codeAgeOf,
  dateOf,
  daysSoFar,
  HANDLE,
  languagesOf,
  localDate,
  streakOf,
  weekdayOf,
} from "./year";

const repository = (
  commits: number,
  languages: Record<string, number>,
  isPrivate = false,
) => ({
  contributions: { totalCount: commits },
  repository: {
    isPrivate,
    languages: {
      totalSize: Object.values(languages).reduce((a, b) => a + b, 0),
      edges: Object.entries(languages).map(([name, size]) => ({
        size,
        node: { name, color: null },
      })),
    },
  },
});

test("the year stops at its last day", () => {
  expect(daysSoFar(new Date("2026-01-01T12:00:00Z"))).toBe(1);
  expect(daysSoFar(new Date("2026-12-19T12:00:00Z"))).toBe(353);
  expect(daysSoFar(new Date("2027-03-01T12:00:00Z"))).toBe(365);
  expect(dateOf(344).toISOString().slice(0, 10)).toBe("2026-12-11");
  // 10 pm of the 19th where the visitor is, whatever day it is in UTC
  expect(daysSoFar(localDate(new Date(2026, 11, 19, 22)))).toBe(353);
});

test("handles follow GitHub's rule", () => {
  expect(HANDLE.test("luannzin")).toBe(true);
  expect(HANDLE.test("a-b")).toBe(true);
  for (const bad of ["", "-a", "a-", "a--b", "a b", "a/b", "x".repeat(40)])
    expect(HANDLE.test(bad)).toBe(false);
});

test("languages weigh by commits, and private repositories count only for their person", () => {
  const repositories = [
    repository(30, { TypeScript: 50, CSS: 50 }),
    repository(10, { Rust: 100 }),
    repository(40, { Secret: 100 }, true),
    repository(5, {}),
  ];
  expect(
    languagesOf(repositories).map(({ name, share }) => [name, share]),
  ).toEqual([
    ["TypeScript", 0.375],
    ["CSS", 0.375],
    ["Rust", 0.25],
  ]);
  expect(languagesOf(repositories, true)[0]).toMatchObject({
    name: "Secret",
    share: 0.5,
  });
});

const EMPTY = Array<number>(365).fill(0);
const ONE = EMPTY.with(40, 1);

test("an empty year and a year of one commit have no facts", () => {
  for (const days of [EMPTY, ONE, [0], [1]]) {
    expect(weekdayOf(days)).toBeNull();
    expect(biggestDayOf(days)).toBeNull();
    expect(streakOf(days)).toBeNull();
  }
});

test("the weekday is the date's own, and a weekend is Saturday and Sunday", () => {
  // 1 January 2026 is a Thursday, the 3rd and the 4th are its first weekend
  const days = [1, 2, 0, 1, 1, 1, 1, 1, 1, 0, 0];
  expect(weekdayOf(days)).toEqual({
    totals: [1, 1, 1, 1, 2, 3, 0],
    best: 5,
    weekends: { worked: 1, of: 2 },
  });
  expect(weekdayOf([1, 1, 1, 1, 1, 1, 1])).toBeNull(); // a tie has no winner
});

test("the biggest day is measured against a normal green one", () => {
  expect(biggestDayOf([2, 0, 3, 30, 0, 4, 1])).toEqual({
    day: 3,
    count: 30,
    times: 10,
  });
  expect(biggestDayOf([1, 1, 1, 1])).toBeNull();
});

test("the streak is the longest run, and today can't break it yet", () => {
  const now = new Date("2026-01-08T12:00:00Z");
  const run = { first: 4, last: 6, length: 3 };
  expect(streakOf([1, 1, 1, 0, 1, 1, 1, 0], now)).toEqual({
    ...run,
    alive: true,
  });
  expect(streakOf([0, 0, 0, 1, 1, 1, 0, 0], now)?.alive).toBe(false);
  expect(streakOf([1, 1, 0, 1], now)).toBeNull();
  // an answer from yesterday knows nothing about today
  expect(streakOf([0, 0, 0, 0, 1, 1, 0], now)).toBeNull();
  expect(streakOf([0, 0, 0, 1, 1, 1], now)?.alive).toBe(true);
  // and where it is still the 7th, the 8th hasn't been missed
  const before = new Date(2026, 0, 7, 22);
  expect(streakOf([0, 0, 0, 1, 1, 1, 0, 0], before)?.alive).toBe(true);
  // once the year is over its last day can't be saved anymore
  const full = EMPTY.map((_, day) => (day > 350 && day < 364 ? 1 : 0));
  expect(streakOf(full, new Date("2026-12-31T12:00:00Z"))?.alive).toBe(true);
  expect(streakOf(full, new Date("2027-01-02T12:00:00Z"))?.alive).toBe(false);
});

test("the code's age leaves out what we can't date", () => {
  const language = (name: string, share: number) => ({
    name,
    share,
    color: "",
  });
  expect(
    codeAgeOf([
      language("TypeScript", 0.6),
      language("CSS", 0.2),
      language("Brainrot", 0.2),
    ]),
  ).toEqual({
    age: 18, // 14 for three quarters of it, 30 for the rest
    languages: [
      { name: "CSS", born: 1996 },
      { name: "TypeScript", born: 2012 },
    ],
  });
  expect(
    codeAgeOf([language("constructor", 0.6), language("C", 0.4)]),
  ).toBeNull();
  expect(codeAgeOf([])).toBeNull();
});
