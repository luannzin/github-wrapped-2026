// What broke on somebody's screen, into the logs: `oops` in src/share sends it.
// One line each, so nobody can write a line of the log that looks like ours.
const MOST = 1500;

export async function POST(request: Request) {
  // no more is read than is kept, whatever the body says about its length
  const reader = request.body?.getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for (let read = 0; reader && read < MOST; ) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    read += value.length;
  }
  await reader?.cancel();
  const line = (text: string, most: number) =>
    text.slice(0, most).replace(/\s+/g, " ");
  const said = line(await new Blob(parts).text(), MOST);
  const who = line(request.headers.get("user-agent") ?? "no user agent", 200);
  console.error(`[client] ${who} | ${said}`);
  return new Response(null, { status: 204 });
}
