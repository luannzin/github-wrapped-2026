import { expect, test } from "bun:test";
import {
  type Commit,
  featOf,
  hoursOf,
  nightOf,
  pagesOf,
  raceOf,
  sayable,
  wordOf,
} from "./commits";

const commit = (over: Partial<Commit> = {}): Commit => ({
  repo: "ana/one",
  date: "2026-05-10T14:00:00-03:00",
  web: false,
  subject: "tidy",
  merge: false,
  others: [],
  ...over,
});
const at = (...times: string[]) =>
  times.map((time) => commit({ date: `2026-${time}:00-03:00` }));
const says = (...subjects: string[]) =>
  subjects.map((subject) => commit({ subject }));

test("without commits there are no facts", () => {
  for (const fact of [hoursOf, nightOf, wordOf, featOf])
    expect(fact([])).toBeNull();
  expect(raceOf([], [])).toBeNull();
  expect(pagesOf([])).toEqual([]);
});

test("pages go to the biggest first, but a giant leaves room for the rest", () => {
  const head = (repo: string, commits: number) => ({
    repo,
    commits,
    color: "",
  });
  const pages = pagesOf([head("giant", 3000), head("small", 60)]);
  const skips = (repo: string) =>
    pages.filter((page) => page.head.repo === repo).map(({ skip }) => skip);
  expect(skips("small")).toEqual([0]);
  // the giant's seven are spread over its thirty
  expect(skips("giant")).toEqual([0, 400, 800, 1200, 1700, 2100, 2500]);
  // and nobody is read twice
  expect(pagesOf([head("two", 101)]).map(({ skip }) => skip)).toEqual([0, 100]);
});

test("the race is the five biggest, month by month", () => {
  const heads = "abcdefg"
    .split("")
    .map((repo) => ({ repo, color: "#000", commits: 1 }));
  const months = [
    new Map([
      ["a", 1],
      ["b", 5],
    ]),
    new Map("bcdefg".split("").map((repo, i) => [repo, i + 2])),
  ];
  const race = raceOf(heads, months);
  expect(race?.map(({ repo, commits }) => [repo, commits])).toEqual([
    ["b", 7],
    ["g", 7],
    ["f", 6],
    ["e", 5],
    ["d", 4],
  ]);
  expect(race?.[0].months).toEqual([5, 2]);
  expect(raceOf(heads.slice(0, 1), months)).toBeNull();
});

test("the latest night is the deepest one, not the last hour of the day", () => {
  expect(nightOf(at("03-01T23:59", "05-02T02:10", "06-01T15:00"))).toEqual({
    day: 121,
    time: "02:10",
    repo: "ana/one",
    message: "tidy",
  });
  // 4:50 after a 1:30 is a night, and so is everything that follows it
  expect(nightOf(at("03-01T01:30", "03-01T04:50"))?.time).toBe("04:50");
  // 5:10 after a 23:00 is somebody who slept, and what follows is their morning
  expect(nightOf(at("02-28T23:00", "03-01T05:10", "03-01T05:50"))?.time).toBe(
    "23:00",
  );
  expect(nightOf(at("03-01T05:10", "03-01T19:00"))).toBeNull();
});

test("a server's UTC is not the person's clock, unless they live there", () => {
  const utc = commit({ date: "2026-03-01T03:00:00Z" });
  expect(nightOf([utc])).toBeNull();
  expect(nightOf([...at("03-01T14:00"), utc])).toBeNull();
  const london = commit({ date: "2026-07-01T14:00:00+01:00" });
  expect(nightOf([london, utc])?.time).toBe("03:00");
  expect(hoursOf([...Array(10).fill(london), utc])?.[3]).toBe(1);
  expect(hoursOf(Array(9).fill(london))).toBeNull();
});

test("a pull request merged while they slept is nobody's night", () => {
  const [asleep] = at("03-01T03:00");
  expect(nightOf([{ ...asleep, web: true }])).toBeNull();
  expect(hoursOf(Array(10).fill({ ...asleep, web: true }))).toBeNull();
});

test("the word is what they say, once per commit, in either language", () => {
  expect(
    wordOf(
      says(
        "fix(stage): the thing, fix it for good",
        "Fix typo",
        "fix: typo",
        "feat(ui): add a typo",
        "chore: release v1.2.3",
        "Merge branch 'fix'",
        "bump fix from 1 to 2",
      ),
    ),
  ).toEqual({
    word: "fix",
    letters: "FIX",
    count: 3,
    next: [
      { word: "typo", count: 3 },
      { word: "thing", count: 1 },
    ],
  });
  expect(
    wordOf(says("Correção do botão", "mais uma correção", "correção")),
  ).toMatchObject({ word: "correção", letters: "CORRECAO", count: 3 });
  // code and numbers aren't words
  expect(
    wordOf(says(..."123".split("").map((n) => `\`x\` useThing a.b v${n}`))),
  ).toBeNull();
  // one the squares can't spell still wins, and the second never takes its place
  for (const won of ["修复", "refactorizing"])
    expect(
      wordOf(says(`${won} typo`, `${won} typo`, `${won} typo`, won)),
    ).toBeNull();
});

test("what can't go on a screen doesn't", () => {
  for (const fine of [
    "fix this damn bug",
    "bump next@16.1 to 16.2",
    "Simplify the birthday bound with finite coefficient fibres (#1)",
    "atualiza a computação do total",
  ])
    expect(sayable(fine)).toBe(fine);
  for (const bad of [
    "",
    "see https://example.com/x",
    "read bit.ly/abc",
    "mail ana@example.com",
    "revert 9fceb02d0ae598e95dc970b74767f19372d61af8",
    "key sk-abc123",
    `use ${"aB3".repeat(8)}`,
    "senha: hunter2",
    "call 5511999999999",
    "fuck you, linter",
    "seu Idiota",
  ])
    expect(sayable(bad)).toBeNull();
  expect(sayable("evil\u202e txt")).toBe("evil txt");
});

test("the feat merges every spelling of the same one", () => {
  const ai = (name: string, email: string) => ({ name, email, login: null });
  const bia = { name: "Bia", email: "bia@example.com", login: "bia" };
  const signed = (...others: Commit["others"]) => commit({ others });
  const commits = [
    signed(ai("Claude Opus 5.5", "noreply@anthropic.com"), bia),
    signed(
      ai("Claude", "noreply@anthropic.com"),
      ai("claude[bot]", "1+claude[bot]@users.noreply.github.com"),
    ),
    signed({ name: "Claude", email: "c@example.com", login: "claude" }),
    signed(bia, ai("dependabot[bot]", "1+dependabot[bot]@users.noreply.x")),
    commit(),
  ];
  expect(featOf(commits)).toEqual({
    name: "Claude",
    login: null,
    ai: true,
    commits: 3,
    of: 5,
  });
  // a person called Claude is a person, and an email is never a name
  const monet = { name: "Claude Monet", email: "cm@example.com", login: null };
  expect(featOf([signed(monet), signed(monet)])?.ai).toBe(false);
  const shy = { name: "bia@example.com", email: "bia@example.com" };
  expect(featOf(Array(2).fill(signed({ ...shy, login: "bia" })))?.name).toBe(
    "bia",
  );
  expect(featOf(Array(2).fill(signed({ ...shy, login: null })))).toBeNull();
  expect(featOf([signed(bia)])).toBeNull();
  const action = ai("GitHub Action", "action@github.com");
  expect(featOf([signed(action), signed(action)])).toBeNull();
});
