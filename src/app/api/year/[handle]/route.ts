import { failure, handleOf } from "@/lib/github";
import { yearOf } from "../read";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/year/[handle]">,
) {
  const handle = await handleOf(request, params);
  return handle ? yearOf(handle) : failure("missing");
}
