import {
  type Commit,
  type Commits,
  featOf,
  hoursOf,
  nightOf,
  type Peak,
  pagesOf,
  raceOf,
  wordOf,
} from "@/lib/commits";
import { failure, github, KEEP, MINE } from "@/lib/github";
import { habitsOf } from "@/lib/pack";
import { biggestDayOf, dateOf, daysSoFar, YEAR } from "@/lib/year";

// The last commit of a branch is slow to find, so it's asked of ten
// repositories only, apart from the months.
const HEADS = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    id
    login
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      contributionCalendar { weeks { contributionDays { contributionCount } } }
      commitContributionsByRepository(maxRepositories: 10) {
        contributions { totalCount }
        repository {
          nameWithOwner
          isPrivate
          createdAt
          primaryLanguage { name color }
          defaultBranchRef { target { oid } }
        }
      }
    }
  }
}`;

const monthsQuery = (count: number) => `query($login: String!) {
  user(login: $login) {
    ${Array.from({ length: count }, (_, month) => {
      const from = new Date(Date.UTC(YEAR, month, 1)).toISOString();
      const to = new Date(Date.UTC(YEAR, month + 1, 1) - 1000).toISOString();
      return `m${month}: contributionsCollection(from: "${from}", to: "${to}") {
        commitContributionsByRepository(maxRepositories: 25) {
          contributions { totalCount }
          repository { nameWithOwner }
        }
      }`;
    }).join("\n")}
  }
}`;

const DAY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      restrictedContributionsCount
      commitContributionsByRepository(maxRepositories: 100) {
        contributions { totalCount }
        repository { nameWithOwner isPrivate }
      }
    }
  }
}`;

/** What that day went to, null when GitHub doesn't answer. */
async function peakOf(
  login: string,
  day: number,
  token?: string,
): Promise<Peak | null> {
  const date = dateOf(day).toISOString().slice(0, 10);
  const { data } = await github(
    DAY,
    { login, from: `${date}T00:00:00Z`, to: `${date}T23:59:59Z` },
    token,
  );
  if (!data?.user) return null;
  const {
    restrictedContributionsCount: restricted,
    commitContributionsByRepository: all,
  }: {
    restrictedContributionsCount: number;
    commitContributionsByRepository: ByRepository[];
  } = data.user.contributionsCollection;
  const shown = ({ repository }: ByRepository) =>
    !repository.isPrivate || !!token;
  const heads = all
    .filter(shown)
    .sort((a, b) => b.contributions.totalCount - a.contributions.totalCount);
  return {
    day,
    repo: heads[0]?.repository.nameWithOwner ?? null,
    commits: heads[0]?.contributions.totalCount ?? 0,
    repos: heads.length,
    hidden: all
      .filter((repository) => !shown(repository))
      .reduce(
        (sum, { contributions }) => sum + contributions.totalCount,
        restricted,
      ),
  };
}

// A day wider than the year on each side, which the authors' own clocks cut.
const HISTORY = `query($owner: String!, $name: String!, $id: ID!, $after: String) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef {
      target {
        ... on Commit {
          history(first: 100, after: $after, author: { id: $id }, since: "${YEAR - 1}-12-31T00:00:00Z", until: "${YEAR + 1}-01-01T23:59:59Z") {
            nodes {
              messageHeadline
              committedViaWeb
              author { date }
              parents { totalCount }
              authors(first: 10) { nodes { name email user { login } } }
            }
          }
        }
      }
    }
  }
}`;

type ByRepository = {
  contributions: { totalCount: number };
  repository: {
    nameWithOwner: string;
    isPrivate: boolean;
    createdAt: string;
    primaryLanguage: { name: string; color: string | null } | null;
    defaultBranchRef: { target: { oid: string } } | null;
  };
};

type Node = {
  messageHeadline: string;
  committedViaWeb: boolean;
  author: { date: string };
  parents: { totalCount: number };
  authors: {
    nodes: { name: string; email: string; user: { login: string } | null }[];
  };
};

/** The `Commits` of a handle, up to eleven GitHub points read while the person
 *  plays the first screens. With the person's own token the private repositories
 *  are read and named too, and only they get it. */
export async function commitsOf(handle: string, token?: string) {
  const monthly = github(
    monthsQuery(dateOf(daysSoFar() - 1).getUTCMonth() + 1),
    { login: handle },
    token,
  );
  const { data, missing } = await github(
    HEADS,
    {
      login: handle,
      from: `${YEAR}-01-01T00:00:00Z`,
      to: `${YEAR}-12-31T23:59:59Z`,
    },
    token,
  );
  const user = data?.user;
  if (!user) return failure(missing ? "missing" : "busy");

  const year: {
    totalCommitContributions: number;
    contributionCalendar: {
      weeks: { contributionDays: { contributionCount: number }[] }[];
    };
    commitContributionsByRepository: ByRepository[];
  } = user.contributionsCollection;
  const biggest = biggestDayOf(
    year.contributionCalendar.weeks
      .flatMap((week) => week.contributionDays)
      .slice(0, daysSoFar())
      .map((day) => day.contributionCount),
  );
  const peaking = biggest && peakOf(handle, biggest.day, token);
  const heads = year.commitContributionsByRepository
    .filter(({ repository }) => !repository.isPrivate || !!token)
    .map(({ contributions, repository }) => ({
      repo: repository.nameWithOwner,
      born: repository.createdAt.startsWith(`${YEAR}-`)
        ? new Date(repository.createdAt).getUTCMonth()
        : null,
      language: repository.primaryLanguage?.name ?? null,
      color: repository.primaryLanguage?.color ?? "#8b949e",
      commits: contributions.totalCount,
      oid: repository.defaultBranchRef?.target.oid,
    }));

  const pages = await Promise.all(
    pagesOf(heads).map(async ({ head: { repo, oid }, skip }) => {
      const [owner, name] = repo.split("/");
      const { data } = await github(
        HISTORY,
        {
          owner,
          name,
          id: user.id,
          // GitHub's own cursor: the branch's last commit and how many to skip
          after: skip ? `${oid} ${skip - 1}` : null,
        },
        token,
      );
      const nodes: Node[] | undefined =
        data?.repository?.defaultBranchRef?.target?.history?.nodes;
      if (!nodes) return null;
      return nodes.map((node): Commit => {
        const [me, ...others] = node.authors.nodes;
        return {
          repo,
          date: node.author.date,
          web: node.committedViaWeb,
          subject: node.messageHeadline,
          merge: node.parents.totalCount > 1,
          others: others
            .map(({ name, email, user }) => ({
              name,
              email,
              login: user?.login ?? null,
            }))
            // themself again, from another address
            .filter(
              ({ name, login }) =>
                login !== user.login &&
                name !== me?.name &&
                name.toLowerCase() !== user.login.toLowerCase(),
            ),
        };
      });
    }),
  );
  // a rebase leaves copies of a commit behind: the same second, the same words
  const commits = [
    ...new Map(
      pages
        .flatMap((page) => page ?? [])
        .filter(({ date }) => date.startsWith(`${YEAR}-`))
        .map((commit) => [`${commit.date} ${commit.subject}`, commit]),
    ).values(),
  ];

  const peak = await peaking;
  const { data: byMonth } = await monthly;
  const months = Object.values<{
    commitContributionsByRepository: ByRepository[];
  }>(byMonth?.user ?? {}).map(
    (month) =>
      new Map(
        month.commitContributionsByRepository.map(
          ({ contributions, repository }) => [
            repository.nameWithOwner,
            contributions.totalCount,
          ],
        ),
      ),
  );

  const of = year.totalCommitContributions;
  const race = raceOf(heads, months);
  const habits = race && habitsOf(race, commits, of);
  const answer: Commits = {
    read: commits.length,
    of,
    race: habits && race.map((racer, i) => ({ ...racer, habit: habits[i] })),
    hours: hoursOf(commits),
    peak,
    night: nightOf(commits),
    word: wordOf(commits),
    feat: featOf(commits),
  };
  // what GitHub didn't answer is asked again soon
  const whole = byMonth && pages.every(Boolean) && (peak || !biggest);
  return Response.json(answer, {
    headers: token
      ? MINE
      : whole
        ? KEEP
        : { "Cache-Control": "public, s-maxage=60" },
  });
}
