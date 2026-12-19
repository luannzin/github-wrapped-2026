import type { Commits } from "@/lib/commits";
import { petOf } from "@/lib/pet";
import { HANDLE, type Year } from "@/lib/year";
import { linkCard } from "@/share/link-card";

// The image of a pasted /{handle}. It asks our own addresses for the year and the
// commits, so the CDN answers with what the story of that day reads, and GitHub
// isn't asked twice. The CDN keeps the image as long as it keeps the year.
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/card/[handle]">,
) {
  const { origin, searchParams } = new URL(request.url);
  const { handle } = await params;
  // nobody waits longer than `most` for a preview
  const ask = async (what: string, most: number) =>
    HANDLE.test(handle)
      ? fetch(`${origin}/api/${what}/${handle.toLowerCase()}`, {
          signal: AbortSignal.timeout(most),
        }).catch(() => null)
      : null;
  const [found, read] = await Promise.all([
    ask("year", 9_000),
    ask("commits", 2_500).then(async (answer) =>
      // What GitHub only half answered can't be kept by a browser, and the story
      // may tell another animal when it has the rest
      answer?.ok &&
      /\bmax-age=[1-9]/.test(`${answer.headers.get("Cache-Control")}`)
        ? ((await answer.json().catch(() => null)) as Commits | null)
        : null,
    ),
  ]);
  const year: Year | null = found?.ok ? await found.json() : null;
  const pet = year && read ? petOf(year, read)?.name : undefined;
  // A handle that doesn't exist may exist tomorrow; a busy GitHub is back in a
  // minute, and so are commits that were still being read
  const kept =
    year && (read || !year.total) ? 86400 : found?.status === 404 ? 3600 : 60;
  return linkCard(
    year,
    searchParams.has("pt") ? "pt" : "en",
    {
      "Cache-Control": `public, s-maxage=${kept}, stale-while-revalidate=${kept * 7}, max-age=300`,
    },
    pet,
  );
}
