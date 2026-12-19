import { failure, github, handleOf, KEEP } from "@/lib/github";
import { daysSoFar, languagesOf, YEAR, type Year } from "@/lib/year";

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

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/year/[handle]">,
) {
  const handle = await handleOf(request, params);
  if (!handle) return failure("missing");

  const soFar = daysSoFar();
  // as many days of last year, and never a day of this one
  const lastTo = Date.UTC(YEAR - 1, 0, Math.min(365, soFar), 23, 59, 59);
  const { data, missing } = await github(QUERY, {
    login: handle,
    from: `${YEAR}-01-01T00:00:00Z`,
    to: `${YEAR}-12-31T23:59:59Z`,
    lastFrom: `${YEAR - 1}-01-01T00:00:00Z`,
    lastTo: new Date(lastTo).toISOString(),
  });
  const user = data?.user;
  if (!user) return failure(missing ? "missing" : "busy");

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
  return Response.json(year, { headers: KEEP });
}
