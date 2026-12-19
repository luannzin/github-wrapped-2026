// A year as the story needs it, and the facts read from it. Pure: the server
// shapes GitHub's answer with it and the client reads it.

export const YEAR = 2026;

// GitHub's own rule for a handle: letters, digits and single hyphens, 39 at most.
export const HANDLE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export type Language = { name: string; color: string; share: number };

export type Year = {
  login: string;
  total: number;
  /** Contributions per day, from 1 January on. */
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
export function languagesOf(repositories: Repository[]): Language[] {
  const commits = new Map<string, { color: string; commits: number }>();
  let all = 0;
  for (const { contributions, repository } of repositories) {
    const { totalSize, edges } = repository.languages;
    if (repository.isPrivate || totalSize === 0) continue;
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
