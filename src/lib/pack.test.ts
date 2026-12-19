import { expect, test } from "bun:test";
import type { Commit, Racer } from "./commits";
import { habitsOf } from "./pack";

const racer = (
  repo: string,
  months: number[],
  born: number | null = null,
): Racer => ({
  repo,
  language: null,
  color: "#ffffff",
  born,
  commits: months.reduce((a, b) => a + b, 0),
  months,
});
const at = (repo: string, hour: string, times: number): Commit[] =>
  Array.from({ length: times }, () => ({
    repo,
    date: `2026-05-10T${hour}:00:00-03:00`,
    web: false,
    subject: "tidy",
    merge: false,
    others: [],
  }));

test("each project is the animal of what it did", () => {
  const cases: [string, Racer, Commit[]?][] = [
    ["ghost", racer("a", [30, 30, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0])],
    ["cat", racer("a", [20, 0, 0, 0, 0, 0, 0, 20, 0, 0, 0, 20])],
    ["turtle", racer("a", [4, 5, 4, 5, 4, 5, 4, 5, 4, 5, 4, 5])],
    ["rabbit", racer("a", [2, 0, 2, 40, 2, 0, 2, 2, 0, 2, 2, 2])],
    ["chick", racer("a", [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 12], 10)],
    ["bear", racer("a", [0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5])],
    [
      "owl",
      racer("a", [0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5], 8),
      at("a", "02", 20),
    ],
    ["bee", racer("a", [0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5], 8)],
  ];
  for (const [name, project, commits = []] of cases)
    expect(habitsOf([project], commits, 1000)[0].name).toBe(name as "bee");
  expect(habitsOf([racer("a", [5, 5, 5, 5])], [], 30)[0]).toEqual({
    name: "dog",
    share: 2 / 3,
  });
});

test("nobody is the same animal while another one is true", () => {
  const spent = [50, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const habits = habitsOf(
    ["a", "b", "c", "d", "e"].map((repo) => racer(repo, spent)),
    [],
    1000,
  );
  // the last one has nothing else to be
  expect(habits.map(({ name }) => name)).toEqual([
    "ghost",
    "rabbit",
    "mouse",
    "bee",
    "ghost",
  ]);
  expect(habits[1]).toEqual({ name: "rabbit", month: 0, count: 50 });
});

test("the smallest one gives its animal to whoever has no other", () => {
  const [, spike, small] = habitsOf(
    [
      racer("a", [0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5], 8),
      racer("b", [0, 0, 0, 0, 0, 0, 0, 0, 2, 9, 1, 1], 8),
      racer("c", [0, 0, 0, 0, 0, 0, 0, 0, 1, 8, 0, 1], 8),
    ],
    [],
    1000,
  );
  expect([spike.name, small.name]).toEqual(["rabbit", "mouse"]);
});
