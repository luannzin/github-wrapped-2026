import { failure, github, KEEP, MINE } from "@/lib/github";
import { daysSoFar, languagesOf, totalOf, YEAR, type Year } from "@/lib/year";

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

type Day = { contributionCount: number; contributionLevel: string };

/** The `Year` of a handle. With the person's own token it has their private
 *  repositories in it too, and only they get it. */
export async function yearOf(handle: string, token?: string) {
  const soFar = daysSoFar();
  // as many days of last year, and never a day of this one
  const lastTo = Date.UTC(YEAR - 1, 0, Math.min(365, soFar), 23, 59, 59);
  const { data, missing } = await github(
    QUERY,
    {
      login: handle,
      from: `${YEAR}-01-01T00:00:00Z`,
      to: `${YEAR}-12-31T23:59:59Z`,
      lastFrom: `${YEAR - 1}-01-01T00:00:00Z`,
      lastTo: new Date(lastTo).toISOString(),
    },
    token,
  );
  const user = data?.user;
  if (!user) return failure(missing ? "missing" : "busy");

  const { contributionCalendar, commitContributionsByRepository, ...totals } =
    user.contributionsCollection;
  // GitHub sends the days that haven't come yet too
  const calendar: Day[] = contributionCalendar.weeks
    .flatMap((week: { contributionDays: Day[] }) => week.contributionDays)
    .slice(0, soFar);
  const days = calendar.map((day) => day.contributionCount);
  const year: Year = {
    login: user.login,
    // GitHub's own total has tomorrow in it, where tomorrow already began
    total: totalOf(days),
    lastYear: user.lastYear.contributionCalendar.totalContributions || null,
    pulls: totals.totalPullRequestContributions,
    reviews: totals.totalPullRequestReviewContributions,
    issues: totals.totalIssueContributions,
    days,
    levels: calendar.map((day) => LEVELS.indexOf(day.contributionLevel)),
    languages: languagesOf(commitContributionsByRepository, !!token).slice(
      0,
      4,
    ),
  };
  return Response.json(year, { headers: token ? MINE : KEEP });
}
