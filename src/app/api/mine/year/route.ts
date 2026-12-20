import { signedIn } from "@/lib/auth";
import { failure } from "@/lib/github";
import { yearOf } from "../../year/read";

export async function GET(request: Request) {
  const me = await signedIn(request);
  return me ? yearOf(me.login, me.token) : failure("busy");
}
