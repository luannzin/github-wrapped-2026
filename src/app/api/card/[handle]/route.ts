import { HANDLE } from "@/lib/year";
import { linkCard } from "@/share/link-card";

// The image of a pasted /{handle}. It asks our own address for the year, so the
// CDN answers and GitHub isn't asked twice. The CDN keeps the image as long as
// it keeps the year.
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/card/[handle]">,
) {
  const { origin, searchParams } = new URL(request.url);
  const { handle } = await params;
  const answer = HANDLE.test(handle)
    ? await fetch(`${origin}/api/year/${handle.toLowerCase()}`, {
        signal: AbortSignal.timeout(9_000), // nobody waits longer for a preview
      }).catch(() => null)
    : null;
  const year = answer?.ok ? await answer.json() : null;
  // A handle that doesn't exist may exist tomorrow; a busy GitHub is back in a
  // minute
  const kept = year ? 86400 : answer?.status === 404 ? 3600 : 60;
  return linkCard(year, searchParams.has("pt") ? "pt" : "en", {
    "Cache-Control": `public, s-maxage=${kept}, stale-while-revalidate=${kept * 7}, max-age=300`,
  });
}
