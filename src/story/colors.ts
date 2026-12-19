// The grounds of the story, and what reads on each of them.

// This dark so that ink or paper reads at 4.5:1 on any language's colour
export const INK = "#010804";
export const PAPER = "#ffffff";
export const LAWN = "#39d353"; // the door: GitHub's brightest day
export const GRASS = "#0b8136"; // the number: deep enough for white squares
export const NIGHT = "#12161c";
export const MERGED = "#8250df"; // the purple of a merged pull request
export const SPONSOR = "#ff80b5"; // the pink of a sponsor's heart
export const WARNING = "#ff9b3d";
export const STAR = "#ffd33d";
export const DELETED = "#cf222e"; // the red of a deleted line
export const LINK = "#0969da";

const channels = (hex: string) =>
  [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

/** Dark or white, whichever reads better on this ground. */
export function inkOn(ground: string) {
  const [r, g, b] = channels(ground).map((channel) => {
    const part = channel / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (light + 0.05) / 0.0518 > 1.05 / (light + 0.05) ? INK : PAPER;
}

/** A colour with this share of the ground in it. */
export function sink(color: string, ground: string, share: number) {
  const under = channels(ground);
  const mixed = channels(color).map((channel, i) =>
    Math.round(channel + (under[i] - channel) * share)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${mixed.join("")}`;
}

// GitHub's own five shades of a day, by day and by night, and the same greens
// lit for the number's ground
const SHADES: Record<string, string[]> = {
  [PAPER]: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
  [NIGHT]: ["#2b333d", "#0e6630", "#1d8c3f", "#2bb04c", "#39d353"],
  [GRASS]: ["#a9ebb8", "#c9f5d2", "#e6fbea", "#ffffff", "#ffffff"],
  [LAWN]: ["#5ddb72", "#8ee79d", "#b6f0c0", "#dbf8e0", "#ffffff"],
  [STAR]: ["#57606a", "#484f58", "#3a4149", "#2f353c", "#24292f"],
};

/** The five shades of a day on this ground: elsewhere the quiet days take more
 *  of the ground. */
export const shadesOn = (ground: string, ink = PAPER): string[] =>
  SHADES[ground] ??
  [0.22, 0.15, 0.09, 0.04, 0].map((share) => sink(ink, ground, share));
