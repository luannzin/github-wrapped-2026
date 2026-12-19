import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { type Locale, translations } from "@/i18n/generated";
import { daysSoFar, YEAR, type Year } from "@/lib/year";
import { INK } from "@/story/colors";
import { graph, number, type Slot } from "@/story/shapes";

// The image of a pasted link, 1200 by 630. Often seen at the size of a thumb,
// so it has one number, one graph and one name.

const GROUND = "#0b8136";
const PAPER = "#ffffff";
const SHADE = "#075c26"; // under every square
/** GitHub's five shades, lit for a green ground: the busier, the whiter. */
const SHADES = ["#2a9350", "#7fcf97", "#b4ebc3", "#e0f8e6", "#ffffff"];

const SIZE = { width: 1200, height: 630 };
const EDGE = 60;
const WIDE = SIZE.width - EDGE * 2;
const GRAPH = { top: 434, tall: 144 };

// The weights the page uses, cut from its typeface: this renderer can't read a
// variable font. Licence in fonts/OFL.txt
const cut = (name: string) =>
  readFile(join(process.cwd(), `src/share/fonts/${name}.ttf`));
const fonts = Promise.all([cut("black"), cut("bold")]);

function Squares({ slots, levels }: { slots: Slot[]; levels: number[] }) {
  return (
    <svg
      aria-hidden="true"
      width={SIZE.width}
      height={SIZE.height}
      viewBox={`0 0 ${SIZE.width} ${SIZE.height}`}
      style={{ position: "absolute", top: 0, left: 0 }}
    >
      {slots.map(({ x, y, s }, day) => (
        <g key={`${x} ${y}`} fill={SHADES[levels[day] ?? 0]}>
          <rect
            x={x - s / 2}
            y={-y - s / 2 + s * 0.16}
            width={s}
            height={s}
            rx={s * 0.14}
            fill={SHADE}
          />
          <rect
            x={x - s / 2}
            y={-y - s / 2}
            width={s}
            height={s}
            rx={s * 0.14}
          />
        </g>
      ))}
    </svg>
  );
}

/** The square that is the person in the story (the feat. scene), on top of the
 *  graph, with the scarf their animal wears: the colour of their language. The
 *  animal itself takes the commits, and those cost GitHub points. */
function Me({ size, scarf }: { size: number; scarf?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size * 1.05}
      viewBox="0 0 100 105"
      style={{
        position: "absolute",
        left: SIZE.width - EDGE - size,
        top: GRAPH.top - size * 1.05 - 10,
      }}
    >
      <rect y="5" width="100" height="100" rx="13" fill={SHADE} />
      <rect width="100" height="100" rx="13" fill={PAPER} />
      <rect x="20" y="32" width="14" height="15" rx="2.5" fill={INK} />
      <rect x="54" y="32" width="14" height="15" rx="2.5" fill={INK} />
      {scarf && (
        <g fill={scarf}>
          <rect y="64" width="100" height="14" />
          <rect x="66" y="64" width="17" height="30" rx="2" />
        </g>
      )}
    </svg>
  );
}

/** Somebody's year, or an invitation when there is no year to show. */
export async function linkCard(
  year: Year | null,
  locale: Locale,
  headers?: Record<string, string>,
) {
  const words = translations[locale].share.link;
  const total = year?.total
    ? year.total.toLocaleString(locale === "pt" ? "pt-BR" : "en-US")
    : null;
  const days = daysSoFar();
  // a digit of this face takes about 0.7em
  const long = 0.7 * (total ?? String(YEAR)).length;
  const tall = Math.min(236, WIDE / long);
  const beside = Math.min(250, WIDE - long * tall - 30);
  const [black, bold] = await fonts;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: `${EDGE - 8}px ${EDGE}px`,
        background: GROUND,
        color: PAPER,
        fontFamily: "bold",
        fontSize: 44,
        letterSpacing: "-0.015em",
      }}
    >
      {year ? (
        <Squares
          slots={graph(year.days.length, {
            x: SIZE.width / 2,
            y: -GRAPH.top - GRAPH.tall / 2,
            w: WIDE,
            h: GRAPH.tall,
          })}
          levels={year.levels}
        />
      ) : (
        <Squares
          slots={number(String(YEAR), days, {
            x: SIZE.width / 2,
            y: -372,
            w: WIDE,
            h: 400,
          })}
          levels={Array.from({ length: days }, (_, day) => 2 + (day % 3))}
        />
      )}
      {year && beside > 120 && (
        <Me size={beside} scarf={year.languages[0]?.color} />
      )}
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span>{year ? `@${year.login}` : words.yours}</span>
        {year && <span>{`GitHub ${YEAR}`}</span>}
      </div>
      {year && (
        <div
          style={{
            position: "absolute",
            left: EDGE,
            bottom: SIZE.height - GRAPH.top + 20,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <span
            style={{
              fontFamily: "black",
              fontSize: tall,
              lineHeight: 1.07, // room for the comma to hang
              letterSpacing: "-0.04em",
              marginLeft: -6,
            }}
          >
            {total ?? YEAR}
          </span>
          <span style={{ fontSize: 54, lineHeight: 1.1 }}>
            {total ? words.contributions : words.quiet}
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
