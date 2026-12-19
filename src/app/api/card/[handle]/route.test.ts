import { afterAll, afterEach, expect, spyOn, test } from "bun:test";
import { GET } from "./route";

const year = { login: "a", total: 3, days: [3], levels: [4], languages: [] };
const asked = spyOn(globalThis, "fetch");
afterEach(() => asked.mockClear());
afterAll(() => asked.mockRestore());

const kept = async (handle: string) => {
  const image = await GET(new Request(`http://x/api/card/${handle}`), {
    params: Promise.resolve({ handle }),
  });
  expect(image.status).toBe(200); // a pasted link always has an image
  await image.arrayBuffer(); // the renderer fetches too: let it finish here
  return image.headers.get("Cache-Control")?.match(/s-maxage=(\d+)/)?.[1];
};

test("a year is kept for a day, and what may change soon for less", async () => {
  asked.mockResolvedValueOnce(Response.json(year));
  expect(await kept("a")).toBe("86400");
  asked.mockResolvedValueOnce(new Response("{}", { status: 404 }));
  expect(await kept("a")).toBe("3600");
  asked.mockRejectedValueOnce(new Error("timeout"));
  expect(await kept("a")).toBe("60");
  expect(String(asked.mock.lastCall?.[0])).toBe("http://x/api/year/a");
});

test("what can't be a handle never reaches the year", async () => {
  await kept("a--b");
  await kept("../admin");
  expect(asked).not.toHaveBeenCalled();
});
