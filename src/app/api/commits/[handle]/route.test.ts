import { afterAll, afterEach, expect, spyOn, test } from "bun:test";
import type { Commits } from "@/lib/commits";
import { commitsOf } from "../read";
import { GET } from "./route";

const byRepository = (nameWithOwner: string, isPrivate = false) => ({
  contributions: { totalCount: 2 },
  repository: {
    nameWithOwner,
    isPrivate,
    createdAt: "2020-05-01T00:00:00Z",
    primaryLanguage: null,
    defaultBranchRef: { target: { oid: "head" } },
  },
});

// GitHub, with two public repositories, the second one out of order
const asked: string[] = [];
const github = (async (_url: string, { body }: { body: string }) => {
  const { query, variables } = JSON.parse(body);
  if (variables.login === "nobody")
    return Response.json({ data: null, errors: [{ type: "NOT_FOUND" }] });
  if (query.includes("history")) {
    asked.push(variables.name);
    // half an answer: the rest of it timed out
    if (variables.name === "broken")
      return Response.json({
        data: { repository: { defaultBranchRef: { target: null } } },
        errors: [{ type: "TIMEOUT" }],
      });
    const author = { name: "Ana B", email: "ana@x.com", user: null };
    const node = (messageHeadline: string) => ({
      messageHeadline,
      committedViaWeb: false,
      author: { date: "2026-03-01T02:00:00-03:00" },
      parents: { totalCount: 1 },
      authors: {
        nodes: [
          author,
          { name: "Bia", email: "bia@x.com", user: null },
          { name: "ANA", email: "ana@work.com", user: null }, // herself again
        ],
      },
    });
    const nodes = [node("one"), node("two"), node("two")];
    return Response.json({
      data: {
        repository: { defaultBranchRef: { target: { history: { nodes } } } },
      },
    });
  }
  const commitContributionsByRepository = [
    byRepository("ana/fine"),
    byRepository("ana/secret", true),
    byRepository("ana/broken"),
  ];
  const contributionDays = [1, 1, 5].map((contributionCount) => ({
    contributionCount,
  }));
  const year = {
    totalCommitContributions: 4,
    contributionCalendar: { weeks: [{ contributionDays }] },
    restrictedContributionsCount: 1,
    commitContributionsByRepository,
  };
  return Response.json({
    data: {
      user: query.includes("m0:")
        ? { m0: year }
        : { id: "1", login: "ana", contributionsCollection: year },
    },
  });
}) as unknown as typeof fetch;

const fake = spyOn(globalThis, "fetch").mockImplementation(github);
afterEach(() => fake.mockClear());
afterAll(() => fake.mockRestore());

const get = (handle: string, search = "") =>
  GET(new Request(`http://x/${search}`), {
    params: Promise.resolve({ handle }),
  });

test("one repository out of order still leaves the rest, and no email", async () => {
  const response = await get("ana");
  const text = await response.text();
  const commits: Commits = JSON.parse(text);
  expect(commits.read).toBe(2); // the copy counts once
  expect(commits.race?.map(({ repo }) => repo)).toEqual([
    "ana/fine",
    "ana/broken",
  ]);
  expect(commits.peak).toEqual({
    day: 2,
    repo: "ana/fine",
    commits: 2,
    repos: 2,
    hidden: 3, // a number, and never a name
  });
  expect(commits.night?.time).toBe("02:00");
  expect(commits.feat).toMatchObject({ name: "Bia", commits: 2, of: 2 });
  expect(asked).toEqual(["fine", "broken"]); // never the private one
  expect(text).not.toContain("x.com");
  expect(text).not.toContain("secret");
  // a year with holes isn't kept for a day
  expect(response.headers.get("Cache-Control")).toContain("s-maxage=60");
});

test("with their own token the private ones are read too, and no CDN keeps them", async () => {
  const response = await commitsOf("ana", "theirs");
  const commits: Commits = await response.json();
  expect(asked).toContain("secret");
  expect(commits.peak).toMatchObject({ repos: 3, hidden: 1 });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  const [, init] = fake.mock.calls[0] as [string, RequestInit];
  expect(init.headers).toEqual({ Authorization: "Bearer theirs" });
});

test("a handle that isn't one never reaches GitHub", async () => {
  expect((await get("a--b")).status).toBe(404);
  // the same handle at another address, to go around the CDN
  expect((await get("ana", "?1")).status).toBe(404);
  expect(fake).not.toHaveBeenCalled();
  expect((await get("nobody")).status).toBe(404);
});

test("the last points of the hour are kept for the years", async () => {
  fake.mockImplementationOnce((async () =>
    Response.json(
      {},
      {
        headers: {
          "x-ratelimit-remaining": "900",
          "x-ratelimit-reset": String(Date.now() / 1000 + 60),
        },
      },
    )) as unknown as typeof fetch);
  await get("nobody");
  fake.mockClear();
  expect((await get("ana")).status).toBe(503);
  expect(fake).not.toHaveBeenCalled();
});
