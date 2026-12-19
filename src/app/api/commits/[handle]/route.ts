import {
  type Commit,
  type Commits,
  featOf,
  hoursOf,
  nightOf,
  pagesOf,
  peakOf,
  raceOf,
  wordOf,
} from "@/lib/commits";
import { failure, github, KEEP } from "@/lib/github";
import { dateOf, daysSoFar, HANDLE, YEAR } from "@/lib/year";

// The last commit of a branch is slow to find, so it's asked of ten
// repositories only, apart from the months.
const HEADS = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    id
    login
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      commitContributionsByRepository(maxRepositories: 10) {
        contributions { totalCount }
        repository {
          nameWithOwner
          isPrivate
          primaryLanguage { color }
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

// A day wider than the year on each side, which the authors' own clocks cut.
const HISTORY = `query($owner: String!, $name: String!, $id: ID!, $after: String) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef {
      target {
        ... on Commit {
          history(first: 100, after: $after, author: { id: $id }, since: "${YEAR - 1}-12-31T00:00:00Z", until: "${YEAR + 1}-01-01T23:59:59Z") {
            nodes {
              messageHeadline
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
    primaryLanguage: { color: string | null } | null;
    defaultBranchRef: { target: { oid: string } } | null;
  };
};

type Node = {
  messageHeadline: string;
  author: { date: string };
  parents: { totalCount: number };
  authors: {
    nodes: { name: string; email: string; user: { login: string } | null }[];
  };
};

// Up to ten GitHub points, read while the person plays the first screens.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/commits/[handle]">,
) {
  const { handle } = await params;
  if (!HANDLE.test(handle)) return failure("missing");

  const monthly = github(
    monthsQuery(dateOf(daysSoFar() - 1).getUTCMonth() + 1),
    { login: handle },
  );
  const { data, missing } = await github(HEADS, {
    login: handle,
    from: `${YEAR}-01-01T00:00:00Z`,
    to: `${YEAR}-12-31T23:59:59Z`,
  });
  const user = data?.user;
  if (!user) return failure(missing ? "missing" : "busy");

  const year: {
    totalCommitContributions: number;
    commitContributionsByRepository: ByRepository[];
  } = user.contributionsCollection;
  const heads = year.commitContributionsByRepository
    .filter(({ repository }) => !repository.isPrivate)
    .map(({ contributions, repository }) => ({
      repo: repository.nameWithOwner,
      color: repository.primaryLanguage?.color ?? "#8b949e",
      commits: contributions.totalCount,
      oid: repository.defaultBranchRef?.target.oid,
    }));

  const pages = await Promise.all(
    pagesOf(heads).map(async ({ head: { repo, oid }, skip }) => {
      const [owner, name] = repo.split("/");
      const { data } = await github(HISTORY, {
        owner,
        name,
        id: user.id,
        // GitHub's own cursor: the branch's last commit and how many to skip
        after: skip ? `${oid} ${skip - 1}` : null,
      });
      if (!data) return null;
      const nodes: Node[] =
        data.repository?.defaultBranchRef?.target.history.nodes ?? [];
      return nodes.map(
        ({ messageHeadline, author, parents, authors }): Commit => {
          const [me, ...others] = authors.nodes;
          return {
            repo,
            date: author.date,
            subject: messageHeadline,
            merge: parents.totalCount > 1,
            others: others
              .map(({ name, email, user }) => ({
                name,
                email,
                login: user?.login ?? null,
              }))
              .filter(
                (other) =>
                  other.login !== user.login && other.name !== me?.name,
              ),
          };
        },
      );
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

  const answer: Commits = {
    read: commits.length,
    of: year.totalCommitContributions,
    race: raceOf(heads, months),
    hours: hoursOf(commits),
    peak: peakOf(commits),
    night: nightOf(commits),
    word: wordOf(commits),
    feat: featOf(commits),
  };
  // what GitHub didn't answer is asked again soon
  const whole = byMonth && pages.every(Boolean);
  return Response.json(answer, {
    headers: whole ? KEEP : { "Cache-Control": "public, s-maxage=60" },
  });
}
