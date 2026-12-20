import { signedIn } from "@/lib/auth";

/** Where GitHub sends them back: to their own year, told with everything. */
export async function GET(request: Request) {
  const me = await signedIn(request);
  return Response.redirect(
    new URL(me ? `/${me.login}?mine` : "/", request.url),
  );
}
