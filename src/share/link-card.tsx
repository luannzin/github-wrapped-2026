import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { type Locale, translations } from "@/i18n/generated";
import type { PetName } from "@/lib/pet";
import { daysSoFar, YEAR, type Year } from "@/lib/year";
import { GRASS, INK, LAWN, PAPER, sink } from "@/story/colors";
import { type Cell, cellsOf } from "@/story/pets";
import { columnOf, graph, number, rowOf, type Slot } from "@/story/shapes";

// The image of a pasted link, 1200 by 630: the first poster, lying down. Often
// seen at the size of a thumb, so it has one number, one graph and one face.

const SHADE = "#06491e"; // under every square
const SIDE = "#a9ccb3"; // of a white one, with the ground on it
/** GitHub's five shades, lit for a green ground: the busier, the whiter. */
const SHADES = ["#2a9350", "#7fcf97", "#b4ebc3", "#e0f8e6", "#ffffff"];

const SIZE = { width: 1200, height: 630 };
const EDGE = 60;
const WIDE = SIZE.width - EDGE * 2;
const FLOOR = 468; // where the graph starts: everybody else stands on it
const FACE = 828; // where whoever stands on it starts

// The weights the page uses, cut from its typeface: this renderer can't read a
// variable font. Licence in fonts/OFL.txt
const cut = (name: string) =>
  readFile(join(process.cwd(), `src/share/fonts/${name}.ttf`));
const fonts = Promise.all([cut("black"), cut("bold")]);

const whole = {
  width: SIZE.width,
  height: SIZE.height,
  viewBox: `0 0 ${SIZE.width} ${SIZE.height}`,
  style: { position: "absolute", top: 0, left: 0 },
} as const;

/** The last weeks of the year printed on the ground, as on every poster, with
 *  the light from over the left shoulder. */
function Ground({ levels }: { levels: number[] }) {
  const cell = SIZE.height / 7;
  return (
    <svg aria-hidden="true" {...whole}>
      <defs>
        <radialGradient id="light" cx="0" cy="0" r="1.2">
          <stop offset="0.3" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </radialGradient>
      </defs>
      {levels.map((level, day) => {
        const week = columnOf(levels.length - 1) - columnOf(day);
        const x = SIZE.width - (week + 1) * cell;
        if (!level || x < -cell) return null;
        return (
          <rect
            key={`${x} ${rowOf(day)}`}
            x={x + 4}
            y={rowOf(day) * cell + 4}
            width={cell - 8}
            height={cell - 8}
            rx="11"
            fill={INK}
            fillOpacity={level * 0.035}
          />
        );
      })}
      <rect width="1200" height="630" fill="url(#light)" />
    </svg>
  );
}

function Squares({ slots, levels }: { slots: Slot[]; levels: number[] }) {
  return (
    <svg aria-hidden="true" {...whole}>
      {slots.map(({ x, y, s }, day) => (
        <g key={`${x} ${y}`} fill={SHADES[levels[day] ?? 0]}>
          <rect
            x={x - s / 2 + s * 0.05}
            y={-y - s / 2 + s * 0.16}
            width={s}
            height={s}
            rx={s * 0.12}
            fill={SHADE}
          />
          <rect
            x={x - s / 2}
            y={-y - s / 2}
            width={s}
            height={s}
            rx={s * 0.12}
          />
        </g>
      ))}
    </svg>
  );
}

/** Their animal, on top of the graph: cut out of white paper, as the stickers of
 *  the last card are, so that a green one is seen on the green. */
function Animal({ cells }: { cells: Cell[] }) {
  const cell = 19.8; // the tallest is 17 of them, and ends under the question
  const rim = 10;
  const at = cells.map(({ x, y, color }) => ({
    x: FACE + rim + x * cell,
    y: FLOOR - rim - (y + 1) * cell,
    color,
  }));
  return (
    <svg aria-hidden="true" {...whole}>
      {[8, 0].map((down) =>
        at.map(({ x, y }) => (
          <rect
            key={`${x} ${y} ${down}`}
            x={x - rim + down / 2}
            y={y - rim + down}
            width={cell + rim * 2}
            height={cell + rim * 2}
            rx={rim}
            fill={down ? SHADE : PAPER}
          />
        )),
      )}
      {at.map(({ x, y, color }) => (
        <rect
          key={`${x} ${y}`}
          x={x + 1.25}
          y={y + 1.25}
          width={cell - 2.5}
          height={cell - 2.5}
          rx="2.5"
          fill={color}
          // a white animal on the white paper is still made of squares
          stroke={sink(color, INK, 0.14)}
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}

/** The square that is the person in the story (the feat. scene), in the same
 *  place, for when nobody knows their animal yet. It wears the same scarf: the
 *  colour of their language. */
function Me({ scarf }: { scarf?: string }) {
  const size = 290;
  return (
    <svg
      aria-hidden="true"
      width={size * 1.3}
      height={size * 1.2}
      viewBox="-8 -14 130 120"
      style={{
        position: "absolute",
        left: FACE,
        top: FLOOR - size * 1.12,
      }}
    >
      <rect x="12" y="5" width="98" height="95" rx="11" fillOpacity="0.2" />
      {[6, 5, 4, 3, 2, 1].map((deep) => (
        <rect
          key={deep}
          x={-deep}
          y={-deep / 3}
          width="100"
          height="100"
          rx="11"
          fill={SIDE}
        />
      ))}
      <rect width="100" height="100" rx="11" fill={PAPER} />
      <rect x="17" y="33" width="23" height="25" rx="3.6" fill={INK} />
      <rect x="61" y="33" width="23" height="25" rx="3.6" fill={INK} />
      {scarf && (
        <g fill={scarf}>
          <rect x="-6" y="70" width="106" height="14" />
          <rect x="66" y="78" width="17" height="17" rx="2" />
        </g>
      )}
    </svg>
  );
}

/** Somebody's year, or an invitation when there is no year to show. `pet` is the
 *  animal the story tells them they are, if it is known. */
export async function linkCard(
  year: Year | null,
  locale: Locale,
  headers?: Record<string, string>,
  pet?: PetName,
) {
  const words = translations[locale].share.link;
  const total = year?.total
    ? year.total.toLocaleString(locale === "pt" ? "pt-BR" : "en-US")
    : null;
  const days = daysSoFar();
  const digits = total ?? String(YEAR);
  // a digit of this face takes about 0.62em, and what parts the thousands half
  const long = 0.62 * digits.replace(/\D/g, "").length + 0.3;
  const tall = Math.min(286, (FACE - EDGE - 28) / long);
  const handle = `@${year?.login}`;
  const [black, bold] = await fonts;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: `${EDGE - 16}px ${EDGE}px`,
        background: GRASS,
        color: PAPER,
        fontFamily: "bold",
        fontSize: 44,
        letterSpacing: "-0.015em",
      }}
    >
      <Ground levels={year?.levels ?? []} />
      {year ? (
        <Squares
          slots={graph(year.days.length, {
            x: SIZE.width / 2,
            y: -FLOOR - 90,
            w: SIZE.width + 12,
            h: 180,
          })}
          levels={year.levels}
        />
      ) : (
        <Squares
          slots={number(String(YEAR), days, {
            x: SIZE.width / 2,
            y: -385,
            w: WIDE,
            h: 490,
          })}
          levels={Array.from({ length: days }, (_, day) => 2 + (day % 3))}
        />
      )}
      {pet ? (
        <Animal cells={cellsOf(pet, year?.languages[0]?.color ?? LAWN)} />
      ) : (
        year && <Me scarf={year.languages[0]?.color} />
      )}
      {year ? (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: Math.min(44, 1340 / handle.length) }}>
            {handle}
          </span>
          <span>{words.dare}</span>
        </div>
      ) : (
        words.yours
      )}
      {year && (
        <div
          style={{
            position: "absolute",
            left: EDGE,
            bottom: SIZE.height - FLOOR + 12,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <span
            style={{
              fontFamily: "black",
              fontSize: tall,
              lineHeight: 1.18, // room for the comma to hang
              letterSpacing: "-0.04em",
              marginLeft: -tall * 0.02,
            }}
          >
            {digits}
          </span>
          <span style={{ fontSize: 46, lineHeight: 1.1 }}>
            {year?.total === 1
              ? words.contribution
              : total
                ? words.contributions
                : words.quiet}
          </span>
        </div>
      )}
    </div>,
    {
      ...SIZE,
      headers,
      fonts: [
        { name: "black", data: black, weight: 900, style: "normal" },
        { name: "bold", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
