// The eight animals a year can be, drawn in squares, 16 to a row. Most look
// straight at you, and only their left half is here: the other is its mirror.

import type { PetName } from "@/lib/pet";

const DARK = "#12161c";
const WHITE = "#ffffff";
const SUN = "#ffb62e";
const TONGUE = "#ff5a6e";

type Drawing = { colors: Record<string, string>; rows: string };

// e is an eye, x anything else as dark, c the scarf. Its loose end hangs on one
// side only: K and k are scarf on the left, and # and o in the mirror.
const MIRRORED: Record<string, string> = { K: "#", k: "o" };

const DRAWINGS: Record<PetName, Drawing> = {
  owl: {
    colors: { "#": "#8a5a3b", d: "#6b4229", o: "#f3d9ae", w: WHITE, b: SUN },
    rows: `
      .##.....
      .####...
      .#######
      .##www##
      .#wwwww#
      .#wweewb
      .#wweewb
      .##wwwbb
      .ccccccc
      d##kkooo
      d##kk#o#
      dd#ooooo
      .d#oo#oo
      ..######
      ...bb...`,
  },
  rabbit: {
    colors: { "#": WHITE, p: "#ffa8c9", o: "#e8edf5", n: TONGUE },
    rows: `
      ..##....
      .#pp#...
      .#pp#...
      .#pp#...
      .#pp#...
      ..#####.
      .#######
      ##ee####
      ##ee####
      #pp####n
      .######o
      ..cccccc
      .##KKooo
      .##KKooo
      ..###ooo
      .####.##`,
  },
  cat: {
    colors: { "#": "#ff9b3d", d: "#e0701a", o: "#fff1dc", n: TONGUE },
    rows: `
      ##......
      #n#.....
      #nn#####
      ####d#d#
      ####d#d#
      ##ee####
      ##ee####
      d###ooon
      ###oooox
      d##ooooo
      .ccccccc
      ..#KK#oo
      .d#KKooo
      .###oooo
      .###.###`,
  },
  dog: {
    colors: { "#": "#d9964f", d: "#9c5f2a", o: "#fff1dc", r: TONGUE },
    rows: `
      ...#####
      ..######
      dd######
      ddd#####
      ddd#ee##
      ddd#ee##
      ddd##ooo
      dd###oxx
      .d##ooox
      ..##oooo
      ...##orr
      ..cccccr
      ..#KK#oo
      ..#KKooo
      ..###.##`,
  },
  octopus: {
    colors: { "#": "#8250df", d: "#6636bd", w: WHITE, n: TONGUE },
    rows: `
      ....####
      ..######
      .##d####
      .#d#####
      ########
      ##wwww##
      ##wwee##
      ##wwee##
      ########
      .#####nn
      .ccccccc
      ##.KK.##
      #d.KK.#d
      ##.##.##
      .#..#..#`,
  },
  bee: {
    colors: { "#": "#ffd33d", w: "#e9f6ff" },
    rows: `
      ....x...
      .....x..
      ....####
      ...#####
      ...#ee##
      ...#ee##
      ...#####
      ww.ccccc
      wwwxxxxx
      www#####
      .ww#####
      ..wxxxxx
      ...xxxxx
      ....####
      .....xxx
      .......x`,
  },
  turtle: {
    colors: { "#": "#7bd67f", s: "#2f8f4e", d: "#1f6b38", o: "#f3e7a8" },
    rows: `
      ..........#####.
      .........#######
      ...ddddd.###ee##
      .ddsssssdd##ee##
      .dsssdsssd######
      dsssdddsssd####.
      dssdsssdssdccc..
      dsssdddsssdccc..
      ddsssdsssddKK...
      .dddddddddoKK...
      #ooooooooooo....
      .###...###......
      .###...###......`,
  },
  rooster: {
    colors: { "#": WHITE, r: "#e5343d", o: "#dfe6ef", b: SUN },
    rows: `
      .......r
      .....r.r
      .....rrr
      ....####
      ...#####
      ...#ee##
      ...#ee#b
      ...###bb
      ...####r
      o.cccccc
      oo##KK##
      ooo#KK##
      ooo#####
      .oo#####
      ...#####
      .....b..
      ....bb..`,
  },
};

/** `lid` is the colour an eye takes when it closes. */
export type Cell = { x: number; y: number; color: string; lid?: string };

/** A pet's squares, from its feet up, on a grid 16 wide. */
export function cellsOf(pet: PetName, scarf: string): Cell[] {
  const { colors, rows: drawn } = DRAWINGS[pet];
  const shades: Record<string, string> = {
    ...colors,
    e: DARK,
    x: DARK,
    c: scarf,
    K: scarf,
    k: scarf,
  };
  const rows = drawn.trim().split(/\s+/);
  return rows
    .flatMap((row, at) => {
      const mirror = [...row].reverse().map((ink) => MIRRORED[ink] ?? ink);
      const y = rows.length - 1 - at;
      return [...row, ...mirror].slice(0, 16).map((ink, x) => ({ x, y, ink }));
    })
    .filter(({ ink }) => ink !== ".")
    .map(({ x, y, ink }) => ({
      x,
      y,
      color: shades[ink],
      lid: ink === "e" ? shades["#"] : undefined,
    }))
    .sort((a, b) => a.y - b.y);
}
