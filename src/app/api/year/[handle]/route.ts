import { daysSoFar, HANDLE, languagesOf, YEAR, type Year } from "@/lib/year";

const QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!, $lastFrom: DateTime!, $lastTo: DateTime!) {
  user(login: $login) {
    login
    lastYear: contributionsCollection(from: $lastFrom, to: $lastTo) {
      contributionCalendar { totalContributions }
    }
    contributionsCollection(from: $from, to: $to) {
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { contributionCount contributionLevel } }
      }
      commitContributionsByRepository(maxRepositories: 100) {
        contributions { totalCount }
        repository {
          isPrivate
          languages(first: 6, orderBy: { field: SIZE, direction: DESC }) {
            totalSize
            edges { size node { name color } }
          }
        }
      }
    }
  }
}`;

const LEVELS = [
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
];

const failure = (error: "missing" | "busy", status: number) =>
  Response.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );

// One GitHub point per handle and per day: the CDN holds the answer, so a
// shared link never reaches GitHub twice.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/year/[handle]">,
) {
  const { handle } = await params;
  if (!HANDLE.test(handle)) return failure("missing", 404);

  const soFar = daysSoFar();
  // as many days of last year, and never a day of this one
  const lastTo = Date.UTC(YEAR - 1, 0, Math.min(365, soFar), 23, 59, 59);
  const answer = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        login: handle,
        from: `${YEAR}-01-01T00:00:00Z`,
        to: `${YEAR}-12-31T23:59:59Z`,
        lastFrom: `${YEAR - 1}-01-01T00:00:00Z`,
        lastTo: new Date(lastTo).toISOString(),
      },
    }),
    // GitHub gives up at 10 seconds
    signal: AbortSignal.timeout(12_000),
  }).catch(() => null);
  if (!answer?.ok) return failure("busy", 503);

  const { data, errors } = await answer.json();
  const user = data?.user;
  if (!user)
    return errors?.[0]?.type === "NOT_FOUND"
      ? failure("missing", 404)
      : failure("busy", 503);

  const { contributionCalendar, commitContributionsByRepository, ...totals } =
    user.contributionsCollection;
  // GitHub sends the days that haven't come yet too
  const days = contributionCalendar.weeks
    .flatMap(
      (week: {
        contributionDays: {
          contributionCount: number;
          contributionLevel: string;
        }[];
      }) => week.contributionDays,
    )
    .slice(0, soFar);
  const year: Year = {
    login: user.login,
    total: contributionCalendar.totalContributions,
    lastYear: user.lastYear.contributionCalendar.totalContributions || null,
    pulls: totals.totalPullRequestContributions,
    reviews: totals.totalPullRequestReviewContributions,
    issues: totals.totalIssueContributions,
    days: days.map(
      (day: { contributionCount: number }) => day.contributionCount,
    ),
    levels: days.map((day: { contributionLevel: string }) =>
      LEVELS.indexOf(day.contributionLevel),
    ),
    languages: languagesOf(commitContributionsByRepository).slice(0, 4),
  };
  return Response.json(year, {
    headers: {
      "Cache-Control":
        "public, s-maxage=86400, stale-while-revalidate=604800, max-age=300",
    },
  });
}
