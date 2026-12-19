import { expect, test } from "bun:test";
import { dateOf, daysSoFar, HANDLE, languagesOf } from "./year";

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
});

test("handles follow GitHub's rule", () => {
  expect(HANDLE.test("luannzin")).toBe(true);
  expect(HANDLE.test("a-b")).toBe(true);
  for (const bad of ["", "-a", "a-", "a--b", "a b", "a/b", "x".repeat(40)])
    expect(HANDLE.test(bad)).toBe(false);
});

test("languages weigh by commits, and private repositories never count", () => {
  const languages = languagesOf([
    repository(30, { TypeScript: 50, CSS: 50 }),
    repository(10, { Rust: 100 }),
    repository(999, { Secret: 100 }, true),
    repository(5, {}),
  ]);
  expect(languages.map(({ name, share }) => [name, share])).toEqual([
    ["TypeScript", 0.375],
    ["CSS", 0.375],
    ["Rust", 0.25],
  ]);
});
