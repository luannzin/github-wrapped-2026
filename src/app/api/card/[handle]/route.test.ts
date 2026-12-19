import { afterAll, afterEach, expect, spyOn, test } from "bun:test";
import { KEEP } from "@/lib/github";
import * as card from "@/share/link-card";
import { GET } from "./route";

const days = Array.from({ length: 300 }, (_, day) => (day % 7 < 2 ? 0 : 3));
const year = { login: "a", total: 3, days, levels: [4], languages: [] };
// up every night, which nobody can tell from the year alone
const night = Array.from({ length: 24 }, (_, hour) => (hour < 5 ? 10 : 0));
const commits = { read: 50, of: 50, race: null, hours: night };
const whole = () => Response.json(commits, { headers: KEEP });

const asked = spyOn(globalThis, "fetch");
const drawn = spyOn(card, "linkCard");
afterEach(() => {
  asked.mockClear();
  drawn.mockClear();
});
afterAll(() => {
  asked.mockRestore();
  drawn.mockRestore();
});

/** How long the image is kept and whose face is on it, from the two answers. */
const made = async (handle: string, ...answers: (Response | Error)[]) => {
  for (const answer of answers)
    if (answer instanceof Error) asked.mockRejectedValueOnce(answer);
    else asked.mockResolvedValueOnce(answer);
  const image = await GET(new Request(`http://x/api/card/${handle}`), {
    params: Promise.resolve({ handle }),
  });
  expect(image.status).toBe(200); // a pasted link always has an image
  await image.arrayBuffer(); // the renderer fetches too: let it finish here
  const kept = image.headers.get("Cache-Control")?.match(/s-maxage=(\d+)/)?.[1];
  return [kept, drawn.mock.lastCall?.[3]];
};

test("a year is kept for a day with its animal, and what may change for less", async () => {
  expect(await made("A", Response.json(year), whole())).toEqual([
    "86400",
    "owl",
  ]);
  expect(asked.mock.calls.slice(0, 2).map(([url]) => String(url))).toEqual([
    "http://x/api/year/a",
    "http://x/api/commits/a",
  ]);
  const missing = () => new Response("{}", { status: 404 });
  expect(await made("a", missing(), missing())).toEqual(["3600", undefined]);
  const late = new Error("timeout");
  expect(await made("a", late, late)).toEqual(["60", undefined]);
});

test("no animal that the story could contradict", async () => {
  const late = new Error("timeout");
  expect(await made("a", Response.json(year), late)).toEqual(["60", undefined]);
  // read by half: the rest is asked again in a minute
  const half = Response.json(commits, {
    headers: { "Cache-Control": "public, s-maxage=60" },
  });
  expect(await made("a", Response.json(year), half)).toEqual(["60", undefined]);
  const empty = Response.json({ ...year, total: 0, days: [0] });
  expect(await made("a", empty, late)).toEqual(["86400", undefined]);
});

test("what can't be a handle never reaches the year", async () => {
  await made("a--b");
  await made("../admin");
  expect(asked).not.toHaveBeenCalled();
});
