// Which animal each project was. Pure. Like the animal of the year, each stands for
// one true thing, read from the project's own months and hours.

import { type Commit, hoursOf, type Racer } from "./commits";
import type { PetName } from "./pet";

export type Creature = PetName | "ghost" | "chick" | "bear" | "mouse";

/** The animal and the numbers that prove it. */
export type Habit = {
  name: Exclude<Creature, "octopus">;
  /** When it happened, from 0. */
  month?: number;
  /** Commits in that month, or months away. */
  count?: number;
  /** Months with a commit. */
  seen?: number;
  /** Of its own commits, or a dog's of the whole year. */
  share?: number;
};

type Claim = { habit: Habit; much: number };

/** Everything that can be said of it, each with its number over what is already a
 *  lot: under 1 it isn't true enough to be the joke. */
function claimsOf(racer: Racer, hours: number[] | null, year: number): Claim[] {
  const { commits, months, born } = racer;
  const now = months.length - 1;
  const first = months.findIndex(Boolean);
  const last = months.findLastIndex(Boolean);
  const seen = months.filter(Boolean).length;
  const most = Math.max(...months);
  // the longest it was left alone before they came back to it
  const away = Math.max(
    ...months
      .slice(first, last)
      .map((busy) => (busy ? "x" : "."))
      .join("")
      .split("x")
      .map((quiet) => quiet.length),
  );
  const between = (from: number, to: number) => {
    const sum = (part: number[] = []) => part.reduce((a, b) => a + b, 0);
    return hours ? sum(hours.slice(from, to)) / sum(hours) : 0;
  };
  const late = between(0, 5);
  const early = between(5, 9);
  const share = commits / year;
  const young = born !== null && now - born < 2;
  const claims: Claim[] = [
    { habit: { name: "ghost", month: last }, much: (now - last) / 3 },
    { habit: { name: "cat", count: away }, much: away / 2 },
    { habit: { name: "chick", month: born ?? 0 }, much: young ? 1.6 : 0 },
    // it was there since another year, and nobody came
    {
      habit: { name: "bear", month: first },
      much: born === null ? first / 3 : 0,
    },
    { habit: { name: "dog", share }, much: share / 0.4 },
    { habit: { name: "owl", share: late }, much: late / 0.25 },
    { habit: { name: "rooster", share: early }, much: early / 0.25 },
    {
      habit: { name: "rabbit", month: months.indexOf(most), count: most },
      much: now ? most / commits / 0.6 : 0,
    },
    // three months in a row are no proof of patience
    {
      habit: { name: "turtle", seen },
      much: now > 2 ? seen / (now + 1) / 0.75 : 0,
    },
  ];
  // and whoever did nothing odd is at work
  return claims
    .filter(({ much }) => much >= 1)
    .concat({ habit: { name: "bee", seen }, much: 0 });
}

/** Whoever makes the strongest case for an animal keeps it. One whose animals were
 *  all taken repeats its best. */
function deal(claims: Claim[][]): Habit[] {
  const given: Habit[] = [];
  const taken = new Set<string>();
  for (const { habit, at } of claims
    .flatMap((all, at) => all.map((claim) => ({ ...claim, at })))
    .sort((a, b) => b.much - a.much)) {
    if (given[at] || taken.has(habit.name)) continue;
    given[at] = habit;
    taken.add(habit.name);
  }
  return claims.map(
    (all, at) => given[at] ?? all.toSorted((a, b) => b.much - a.much)[0].habit,
  );
}

/** An animal for each project, and a different one for as long as that is true. */
export function habitsOf(
  race: Racer[],
  commits: Commit[],
  year: number,
): Habit[] {
  const least = Math.min(...race.map((racer) => racer.commits));
  const packs = [0.5, Number.POSITIVE_INFINITY].map((much) =>
    deal(
      race.map((racer) => {
        const own = commits.filter(({ repo }) => repo === racer.repo);
        const claims = claimsOf(racer, hoursOf(own), year);
        // the smallest of them is a mouse: no feat, so only when it has none of
        // its own, or when that one would do for somebody else
        if (race.length > 2 && racer.commits === least)
          claims.push({ habit: { name: "mouse" }, much });
        return claims;
      }),
    ),
  );
  const kinds = packs.map((pack) => new Set(pack.map(({ name }) => name)).size);
  return packs[kinds[1] > kinds[0] ? 1 : 0];
}
