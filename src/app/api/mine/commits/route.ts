import { signedIn } from "@/lib/auth";
import { failure } from "@/lib/github";
import { commitsOf } from "../../commits/read";

export async function GET(request: Request) {
  const me = await signedIn(request);
  return me ? commitsOf(me.login, me.token) : failure("busy");
}
