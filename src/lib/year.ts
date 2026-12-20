// A year as the story needs it, and the facts read from it. Pure: the server
// shapes GitHub's answer with it and the client reads it.

export const YEAR = 2026;

// GitHub's own rule for a handle: letters, digits and single hyphens, 39 at most.
export const HANDLE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export type Language = { name: string; color: string; share: number };

export type Year = {
  login: string;
  total: number;
  /** Last year's total over the same number of days. Null when there was none. */
  lastYear: number | null;
  /** These three count public work only, while `total` also counts the private
   *  work the person shows on their profile. */
  pulls: number;
  reviews: number;
  issues: number;
  /** Contributions per day, from 1 January to today. */
  days: number[];
  /** GitHub's 0 to 4 shade for each of those days. */
  levels: number[];
  /** The four biggest, from commits in public repositories. Shares add up to 1 or less. */
  languages: Language[];
};

/** The days of the year so far: all of them once the year is over. */
export function daysSoFar(now = new Date()): number {
  const start = Date.UTC(YEAR, 0, 1);
  const length = (Date.UTC(YEAR + 1, 0, 1) - start) / 864e5;
  const passed = Math.floor((now.getTime() - start) / 864e5) + 1;
  return Math.min(length, Math.max(1, passed));
}

/** The visitor's own date, at midnight UTC: GitHub's, in UTC, starts while it
 *  is still 9 pm in Brazil. */
export const localDate = (now = new Date()) =>
  new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

export const totalOf = (days: number[]) => days.reduce((a, b) => a + b, 0);

export function dateOf(day: number): Date {
  return new Date(Date.UTC(YEAR, 0, 1 + day));
}

type Repository = {
  contributions: { totalCount: number };
  repository: {
    isPrivate: boolean;
    languages: {
      totalSize: number;
      edges: { size: number; node: { name: string; color: string | null } }[];
    };
  };
};

// A repository's commits are split between its languages by their size in it.
// A private one counts only when the person reads their own year.
export function languagesOf(
  repositories: Repository[],
  mine = false,
): Language[] {
  const commits = new Map<string, { color: string; commits: number }>();
  let all = 0;
  for (const { contributions, repository } of repositories) {
    const { totalSize, edges } = repository.languages;
    if ((repository.isPrivate && !mine) || totalSize === 0) continue;
    all += contributions.totalCount;
    for (const { size, node } of edges) {
      const entry = commits.get(node.name) ?? {
        color: node.color ?? "#8b949e",
        commits: 0,
      };
      entry.commits += (contributions.totalCount * size) / totalSize;
      commits.set(node.name, entry);
    }
  }
  return [...commits]
    .map(([name, { color, commits }]) => ({
      name,
      color,
      share: commits / all,
    }))
    .sort((a, b) => b.share - a.share);
}

export type Weekday = {
  /** Contributions per day of the week, Sunday first, like `getUTCDay`. */
  totals: number[];
  best: number;
  /** A weekend with work on either day is a worked one. */
  weekends: { worked: number; of: number };
};

/** Null without a week's worth of green days, or when no weekday wins alone. */
export function weekdayOf(days: number[]): Weekday | null {
  if (days.filter(Boolean).length < 7) return null;
  const totals = Array<number>(7).fill(0);
  const weekends = new Map<number, boolean>(); // by the day of its Saturday
  days.forEach((count, day) => {
    const weekday = dateOf(day).getUTCDay();
    totals[weekday] += count;
    if (weekday % 6) return;
    const saturday = weekday === 6 ? day : day - 1;
    weekends.set(saturday, count > 0 || (weekends.get(saturday) ?? false));
  });
  const best = totals.indexOf(Math.max(...totals));
  if (totals.lastIndexOf(totals[best]) !== best) return null;
  const worked = [...weekends.values()].filter(Boolean).length;
  return { totals, best, weekends: { worked, of: weekends.size } };
}

export type BiggestDay = {
  day: number;
  count: number;
  /** How many median green days fit in it. */
  times: number;
};

/** Null when the biggest day isn't at least twice a normal one. */
export function biggestDayOf(days: number[]): BiggestDay | null {
  const green = days.filter(Boolean).sort((a, b) => a - b);
  const count = green.at(-1) ?? 0;
  const normal = green[green.length >> 1];
  if (!count || count < normal * 2) return null;
  return { day: days.indexOf(count), count, times: count / normal };
}

export type Streak = {
  first: number;
  last: number;
  length: number;
  /** Nothing has broken it yet: a today without work still has time. */
  alive: boolean;
};

/** The longest run of green days, the latest one in a tie. Null under 3 days.
 *  Today is the visitor's own, and never later than the day GitHub was read. */
export function streakOf(days: number[], now = new Date()): Streak | null {
  let length = 0;
  let last = 0;
  let run = 0;
  days.forEach((count, day) => {
    run = count ? run + 1 : 0;
    if (!run || run < length) return;
    length = run;
    last = day;
  });
  if (length < 3) return null;
  const date = localDate(now);
  const today = Math.min(days.length, daysSoFar(date)) - 1;
  const over = date.getTime() >= Date.UTC(YEAR + 1, 0, 1);
  const alive = last >= today - (over ? 0 : 1);
  return { first: last - length + 1, last, length, alive };
}

// Each one's first public release, as Wikipedia dates it.
const BORN: Record<string, number> = {
  Assembly: 1947,
  C: 1972,
  Makefile: 1976,
  TeX: 1978,
  Shell: 1979,
  "Objective-C": 1984,
  "C++": 1985,
  Erlang: 1986,
  Perl: 1987,
  Haskell: 1990,
  Python: 1991,
  HTML: 1993,
  Lua: 1993,
  R: 1993,
  Java: 1995,
  JavaScript: 1995,
  PHP: 1995,
  Ruby: 1995,
  CSS: 1996,
  OCaml: 1996,
  "C#": 2000,
  Nix: 2003,
  Scala: 2004,
  PowerShell: 2006,
  SCSS: 2006,
  Clojure: 2007,
  Go: 2009,
  Less: 2009,
  Dart: 2011,
  Kotlin: 2011,
  Elixir: 2012,
  Julia: 2012,
  Rust: 2012,
  TypeScript: 2012,
  Dockerfile: 2013,
  Lean: 2013,
  "Jupyter Notebook": 2014,
  Solidity: 2014,
  Swift: 2014,
  Vue: 2014,
  Svelte: 2016,
  Zig: 2016,
  Astro: 2021,
};

export type CodeAge = {
  age: number;
  /** The languages in the average, oldest first. */
  languages: { name: string; born: number }[];
};

/** The languages' ages weighed by their shares. Null when the languages we know
 *  the birth year of are less than half of the code. */
export function codeAgeOf(languages: Language[]): CodeAge | null {
  const known = languages.filter(({ name }) => Object.hasOwn(BORN, name));
  const covered = known.reduce((sum, { share }) => sum + share, 0);
  if (covered < 0.5) return null;
  const age = known.reduce(
    (sum, { name, share }) => sum + ((YEAR - BORN[name]) * share) / covered,
    0,
  );
  return {
    age: Math.round(age),
    languages: known
      .map(({ name }) => ({ name, born: BORN[name] }))
      .sort((a, b) => a.born - b.born),
  };
}
