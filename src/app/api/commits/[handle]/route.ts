import { failure, handleOf, spare } from "@/lib/github";
import { commitsOf } from "../read";

// When the points run low nobody gets the commits, and everybody still gets a story.
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/commits/[handle]">,
) {
  const handle = await handleOf(request, params);
  if (!handle) return failure("missing");
  return spare() ? commitsOf(handle) : failure("busy");
}
