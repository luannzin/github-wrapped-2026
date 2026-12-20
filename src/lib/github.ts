// The only code that talks to GitHub, and the only reader of GITHUB_TOKEN.

import { HANDLE } from "./year";

// ponytail: each server instance counts only what it sees, and starts by
// believing there is plenty. A shared count, if the limit is ever reached.
let left = 5000;
let refill = 0;

/** A story without commits costs one point and one with them up to twelve, so the
 *  last ones are kept for the years. */
export const spare = () => left > 1000 || Date.now() > refill;

/** One GraphQL question, one point of the 5,000 an hour. `data` is null when
 *  GitHub didn't answer. With the person's own token, the points are theirs. */
export async function github(query: string, variables: object, token?: string) {
  const answer = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token ?? process.env.GITHUB_TOKEN}` },
    body: JSON.stringify({ query, variables }),
    // GitHub gives up at 10 seconds
    signal: AbortSignal.timeout(12_000),
  })
    .then((response) => {
      const remaining = response.headers.get("x-ratelimit-remaining");
      if (remaining && !token) {
        left = Number(remaining);
        refill = Number(response.headers.get("x-ratelimit-reset")) * 1000;
      }
      return response.ok ? response.json() : null;
    })
    .catch(() => null);
  return {
    data: answer?.data ?? null,
    missing: answer?.errors?.[0]?.type === "NOT_FOUND",
  };
}

/** The handle a request is about, null when it isn't one. Nothing may come after
 *  it: for the CDN that is another address, and GitHub would be asked again. */
export async function handleOf(
  request: Request,
  params: Promise<{ handle: string }>,
) {
  const { handle } = await params;
  return HANDLE.test(handle) && !new URL(request.url).search ? handle : null;
}

/** A handle that doesn't exist may exist in an hour. */
export const failure = (error: "missing" | "busy") =>
  Response.json(
    { error },
    error === "missing"
      ? { status: 404, headers: { "Cache-Control": "public, s-maxage=3600" } }
      : { status: 503, headers: { "Cache-Control": "no-store" } },
  );

/** A day in the CDN, so a shared link never reaches GitHub twice. Not a minute
 *  longer: an old year would call a streak dead. */
export const KEEP = {
  "Cache-Control": "public, s-maxage=86400, max-age=300",
};

/** What somebody read with their own token is theirs, and no CDN keeps it. */
export const MINE = { "Cache-Control": "private, no-store" };
