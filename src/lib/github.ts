// The only code that talks to GitHub, and the only reader of GITHUB_TOKEN.

/** One GraphQL question, one point of the 5,000 an hour. `data` is null when
 *  GitHub didn't answer. */
export async function github(query: string, variables: object) {
  const answer = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
    body: JSON.stringify({ query, variables }),
    // GitHub gives up at 10 seconds
    signal: AbortSignal.timeout(12_000),
  })
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  return {
    data: answer?.data ?? null,
    missing: answer?.errors?.[0]?.type === "NOT_FOUND",
  };
}

export const failure = (error: "missing" | "busy") =>
  Response.json(
    { error },
    {
      status: error === "missing" ? 404 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );

/** A day in the CDN, so a shared link never reaches GitHub twice. */
export const KEEP = {
  "Cache-Control":
    "public, s-maxage=86400, stale-while-revalidate=604800, max-age=300",
};
