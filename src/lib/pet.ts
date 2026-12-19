// Which animal a year was. Pure, like the year: every animal stands for one true
// thing about it, and the one that is most unusual wins.

import type { Commits } from "./commits";
import { biggestDayOf, dateOf, type Year } from "./year";

export type PetName =
  | "owl"
  | "rooster"
  | "dog"
  | "octopus"
  | "bee"
  | "rabbit"
  | "cat"
  | "turtle";

/** The animal and the numbers that prove it. */
export type Pet = {
  name: PetName;
  /** Of the commits, made at their hour or in `repo`. */
  share?: number;
  repo?: string;
  /** Days or months with something in them. A rabbit's are the days that hold half
   *  of the year. */
  seen?: number;
  of?: number;
};

const sum = (counts: number[]) => counts.reduce((a, b) => a + b, 0);

/** Null only for a year with nothing in it. */
export function petOf(
  { days }: Pick<Year, "days">,
  commits: Commits | null,
): Pet | null {
  const green = days.filter(Boolean).length;
  if (!green) return null;
  // Each animal with its number over what is already a lot of it: 1 is "that's
  // you", and the furthest past it wins.
  const found: { pet: Pet; much: number }[] = [];

  const hours = commits?.hours;
  if (hours) {
    const between = (from: number, to: number) =>
      sum(hours.slice(from, to)) / sum(hours);
    const late = between(0, 5);
    const early = between(5, 9);
    found.push(
      { pet: { name: "owl", share: late }, much: late / 0.2 },
      { pet: { name: "rooster", share: early }, much: early / 0.25 },
    );
  }

  const race = commits?.race;
  if (race && commits.of) {
    const share = race[0].commits / commits.of;
    const { repo } = race[0];
    found.push({ pet: { name: "dog", share, repo }, much: share / 0.7 });
    if (race.length > 4)
      found.push({ pet: { name: "octopus", share }, much: 0.3 / share });
  }

  const biggest = biggestDayOf(days);
  if (biggest) {
    const sorted = days.toSorted((a, b) => b - a);
    let half = 0;
    for (let left = sum(days) / 2; left > 0; half++) left -= sorted[half];
    found.push({
      // half of it in one day is in two as well, and that has a plural
      pet: { name: "rabbit", seen: Math.max(2, half) },
      much: Math.log(biggest.times) / Math.log(30), // it has no ceiling
    });
  }

  const worked = { seen: green, of: days.length };
  found.push({
    pet: { name: "bee", ...worked },
    much: worked.seen / worked.of,
  });

  const months = new Set<number>();
  days.forEach((count, day) => {
    if (count) months.add(dateOf(day).getUTCMonth());
  });
  const of = dateOf(days.length - 1).getUTCMonth() + 1;
  const best = found.reduce((a, b) => (b.much > a.much ? b : a));
  if (best.much >= 0.85) return best.pet;
  // nothing stands out: there most days, a little nearly every month, or only
  // when they feel like it
  if (green / days.length > 0.6) return { name: "bee", ...worked };
  return months.size / of > 0.7 && green / days.length < 0.35
    ? { name: "turtle", seen: months.size, of }
    : { name: "cat", ...worked };
}
