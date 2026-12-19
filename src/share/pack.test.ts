import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { choose, zip } from "./pack";

const story =
  "number biggest streak weekday languages age projects night word feat pet card"
    .split(" ")
    .map((id) => ({ id }));

test("ten go in a share, with the card that sums it up first", () => {
  expect(choose(story).map(({ id }) => id)).toEqual(
    "card number biggest streak languages projects night word feat pet".split(
      " ",
    ),
  );
  // a chapter nobody told it about still goes
  expect(choose([{ id: "new" }, ...story])).toContainEqual({ id: "new" });
  expect(choose(story, 99)).toHaveLength(story.length);
});

test("a zip opens somewhere else", async () => {
  const pack = await zip(
    [new File(["um"], "1-dia.txt"), new File(["três"], "2-sequência.txt")],
    "ana.zip",
  );
  const folder = await mkdtemp(join(tmpdir(), "pack-"));
  await Bun.write(join(folder, "ana.zip"), pack);
  // Windows and macOS have a tar that reads zips
  const { exitCode, stdout } = Bun.spawnSync({
    cmd: [
      process.platform === "win32" ? "C:/Windows/System32/tar.exe" : "bsdtar",
      ..."-xOf ana.zip".split(" "),
    ],
    cwd: folder,
  });
  await rm(folder, { recursive: true });
  expect(exitCode).toBe(0);
  expect(stdout.toString()).toBe("umtrês");
});
