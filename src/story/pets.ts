// The eight animals a year can be, drawn in squares. Only the left half of each
// is here: they look straight at you, so the other half is its mirror.

import type { PetName } from "@/lib/pet";

const DARK = "#12161c";
const WHITE = "#ffffff";
const SUN = "#ffb62e";
const TONGUE = "#ff5a6e";

type Drawing = { colors: Record<string, string>; half: string };

// e is an eye, x anything else as dark, c the scarf. Its loose end hangs on one
// side only: K and k are scarf on the left, and # and o in the mirror.
const MIRRORED: Record<string, string> = { K: "#", k: "o" };

const DRAWINGS: Record<PetName, Drawing> = {
  owl: {
    colors: { "#": "#8a5a3b", d: "#6b4229", o: "#f3d9ae", w: WHITE, b: SUN },
    half: `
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
    half: `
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
    half: `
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
    half: `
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
    half: `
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
    half: `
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
    colors: { "#": "#7bd67f", s: "#2f8f4e", d: "#1f6b38" },
    half: `
      .....ddd
      ...ddsss
      ..dsssds
      .dssdsss
      .dsssssd
      dssdsssd
      dddddddd
      ###.####
      ###.#ee#
      ##..#ee#
      ....####
      ....cccc
      .....###`,
  },
  rooster: {
    colors: { "#": WHITE, r: "#e5343d", o: "#dfe6ef", b: SUN },
    half: `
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
  const { colors, half } = DRAWINGS[pet];
  const shades: Record<string, string> = {
    ...colors,
    e: DARK,
    x: DARK,
    c: scarf,
    K: scarf,
    k: scarf,
  };
  const rows = half.trim().split(/\s+/);
  return rows
    .flatMap((row, at) => {
      const right = [...row].reverse().map((ink) => MIRRORED[ink] ?? ink);
      const y = rows.length - 1 - at;
      return [...row, ...right].map((ink, x) => ({ x, y, ink }));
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
