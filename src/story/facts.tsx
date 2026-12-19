import type { ReactNode } from "react";
import type { Locale, translations } from "@/i18n/generated";
import type { Commits } from "@/lib/commits";
import {
  biggestDayOf,
  codeAgeOf,
  dateOf,
  daysSoFar,
  streakOf,
  weekdayOf,
  type Year,
} from "@/lib/year";
import {
  DELETED,
  INK,
  LINK,
  MERGED,
  NIGHT,
  PAPER,
  SPONSOR,
  STAR,
  WARNING,
} from "./colors";
import { deal } from "./shapes";
import type { Stage } from "./stage";
import type { Voice } from "./words";

/** One true thing about the year, on a screen of its own: first the question,
 *  while the squares work it out, then the answer. */
export type Fact = {
  id: string;
  ground: string;
  ask: Voice;
  answer: Voice;
  /** What only the squares say, for those who can't see them. */
  figure?: string;
  /** What the page shows among the squares. `data-lane` marks the boxes the
   *  squares fill, `data-counter` what `count` writes on. */
  page?: (landed: boolean) => ReactNode;
  play: (
    stage: Stage,
    on: {
      from: { x: number; y: number };
      lanes: Element[];
      count: (text: string, scale?: number) => void;
      done: () => void;
    },
  ) => void;
};

/** Splits a line at its last space, to be said in two. */
const inTwo = (text: string) => text.replace(/ (\S+)$/, "\n$1");

/** Breaks a long repository name at the hyphen nearest to its middle. */
function breakName(name: string) {
  const spots = [...name.matchAll(/[-_.]/g)].map(({ index }) => index + 1);
  if (name.length < 14 || !spots.length) return name;
  const far = (spot: number) => Math.abs(spot - name.length / 2);
  const spot = spots.reduce((a, b) => (far(b) < far(a) ? b : a));
  return `${name.slice(0, spot)}\n${name.slice(spot)}`;
}

const nameOf = (repo: string) => repo.slice(repo.indexOf("/") + 1);

/** A name on the page, once the last scene has left it. The one that wins lights
 *  up. */
const badge =
  "land relative z-20 rounded-full font-bold transition-colors duration-200 [--late:300ms]";
const lit = "bg-(--ink) text-(--ground)";

/** What a year has to tell, null where it has nothing to say. `commits` can
 *  arrive later than the year, or never. */
export function factsOf(
  year: Year,
  commits: Commits | null,
  locale: Locale,
  words: (typeof translations)[Locale]["story"],
) {
  const language = locale === "pt" ? "pt-BR" : "en-US";
  const digits = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  const write = (value: number) =>
    digits.format(value >= 10 ? Math.round(value) : value);
  const date = (day: number, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, { ...options, timeZone: "UTC" }).format(
      dateOf(day),
    );
  const dayOf = (day: number) => date(day, { day: "numeric", month: "long" });
  // 4 January 2026 was a Sunday
  const weekdayName = (weekday: number, length: "long" | "narrow" = "long") =>
    date(3 + weekday, { weekday: length }).replace("-feira", "");
  // read from a part of the commits, a count is only a floor
  const partial = commits !== null && commits.read < commits.of;
  const atLeast = (count: number) =>
    partial ? words.least({ count: write(count) }) : write(count);

  function biggest(): Fact | null {
    const found = biggestDayOf(year.days);
    if (!found) return null;
    const { day, count, normal, times } = found;
    const told = words.biggest;
    const length = write(count).length;
    return {
      id: "biggest",
      ground: SPONSOR,
      ask: { title: told.ask },
      figure: write(count),
      answer: {
        title: inTwo(dayOf(day)),
        text: told.answer({ normal: write(normal), times: write(times) }),
      },
      page: () => (
        // on the face of the square, and as big as it
        <div
          data-counter
          aria-hidden
          className="relative z-20 m-auto scale-0 font-bold leading-tight"
          style={{ color: INK }}
        >
          <p
            className="font-black leading-none tracking-tight"
            style={{ fontSize: `${50 / (0.7 * Math.max(2, length))}cqmin` }}
          />
          {told.unit}
        </div>
      ),
      play: (stage, { from, count: show, done }) =>
        stage.swell(
          day,
          from,
          SPONSOR,
          (grown) =>
            show(write(Math.round(count * Math.min(1, grown) ** 1.5)), grown),
          done,
        ),
    };
  }

  function streak(): Fact | null {
    const found = streakOf(year.days);
    if (!found) return null;
    const { first, last, length, alive } = found;
    const told = words.streak;
    const days = String(length);
    return {
      id: "streak",
      ground: WARNING,
      ask: { title: told.ask },
      answer: alive
        ? {
            title: told.stands,
            text: told.since({ days, first: dayOf(first) }),
          }
        : {
            title: told.fell,
            text: told.from({ days, first: dayOf(first), last: dayOf(last) }),
          },
      page: () => (
        // the number stands high: the tower falls to its side of the floor
        <div
          aria-hidden
          className="m-auto flex size-full max-w-2xl items-start"
        >
          <div
            data-counter
            className="min-w-0 flex-1 pt-[6cqb] font-black leading-none tracking-tighter"
          >
            <p
              style={{
                fontSize: `min(60cqb, ${60 / (0.72 * Math.max(2, days.length))}cqi)`,
              }}
            />
          </div>
          <div data-lane className="h-full w-[36%]" />
        </div>
      ),
      play: (stage, { lanes, count, done }) =>
        stage.stack(
          lanes[0],
          first,
          length,
          alive,
          WARNING,
          (day) => count(String(day)),
          done,
        ),
    };
  }

  function weekday(): Fact | null {
    const found = weekdayOf(year.days);
    if (!found) return null;
    const { totals, best, weekends } = found;
    const told = words.weekday;
    const title = weekdayName(best);
    const values = {
      count: write(totals[best]),
      worked: String(weekends.worked),
      of: String(weekends.of),
    };
    return {
      id: "weekday",
      ground: MERGED,
      ask: { title: told.ask },
      answer: {
        title: title[0].toUpperCase() + title.slice(1),
        text: !weekends.worked
          ? told.never(values)
          : weekends.worked / weekends.of > 0.85
            ? told.always(values)
            : told.some(values),
      },
      page: (landed) => (
        <div aria-hidden className="m-auto flex size-full max-w-2xl gap-1">
          {totals.map((_, at) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: the weekday is its place
              key={at}
              className="flex min-w-0 flex-1 flex-col items-center gap-3"
            >
              <div data-lane className="min-h-0 w-full flex-1" />
              <span
                className={`grid size-9 place-items-center ${badge} ${landed && at === best ? lit : ""}`}
              >
                {weekdayName(at, "narrow")}
              </span>
            </div>
          ))}
        </div>
      ),
      play: (stage, { lanes, done }) =>
        stage.columns(lanes, totals, MERGED, done),
    };
  }

  function age(): Fact | null {
    const found = codeAgeOf(year.languages);
    if (!found) return null;
    const { age, languages } = found;
    const told = words.age;
    const oldest = languages[0];
    const newest = languages[languages.length - 1];
    const values = {
      oldest: oldest.name,
      born: String(oldest.born),
      newest: newest.name,
      last: String(newest.born),
    };
    const why = languages.length > 1 ? told.many(values) : told.one(values);
    return {
      id: "age",
      ground: PAPER,
      ask: { title: told.ask },
      figure: String(age),
      answer: {
        small: true,
        title: told.title,
        text: `${age < 18 ? told.minor : told.adult} ${why}`,
      },
      play: (stage, { done }) =>
        stage.digits(
          String(age),
          deal(
            year.languages.map((language) => language.share),
            daysSoFar(),
          ),
          year.languages.map((language) => language.color),
          done,
        ),
    };
  }

  function projects(): Fact | null {
    const race = commits?.race;
    if (!race) return null;
    const told = words.projects;
    const [winner] = race;
    const month = (at: number, length: "long" | "short" = "long") =>
      date(at * 30.5 + 10, { month: length }).replace(".", "");
    // who was in front at the end of each month; a tie is the winner's
    const leaders = winner.months.map((_, at) => {
      const sums = race.map(({ months }) =>
        months.slice(0, at + 1).reduce((sum, count) => sum + count, 0),
      );
      const most = Math.max(...sums);
      return most ? race[sums.indexOf(most)] : null;
    });
    const since = leaders.findLastIndex((leader) => leader !== winner) + 1;
    const before = leaders[since - 1];
    const values = { commits: write(winner.commits), month: month(since) };
    // in alphabetical order, so the lanes don't give the answer away
    const racers = race.toSorted((a, b) =>
      nameOf(a.repo).localeCompare(nameOf(b.repo)),
    );
    return {
      id: "projects",
      ground: STAR,
      ask: { title: told.ask },
      answer: {
        title: breakName(nameOf(winner.repo)),
        text: before
          ? told.passed({ ...values, before: nameOf(before.repo) })
          : told.led(values),
      },
      page: (landed) => (
        <div
          aria-hidden
          className="relative m-auto flex size-full max-w-3xl flex-col justify-center gap-3 text-start"
        >
          {racers.map((racer) => (
            <div
              key={racer.repo}
              className="group flex min-h-0 max-h-32 flex-1 flex-col items-start gap-1"
            >
              <span
                className={`max-w-full truncate px-2.5 py-0.5 text-sm ${badge} ${
                  landed
                    ? racer === winner
                      ? lit
                      : ""
                    : "group-data-leads:bg-(--ink) group-data-leads:text-(--ground)"
                }`}
              >
                {nameOf(racer.repo)}
                {landed && (
                  <span className="ms-1.5 font-medium">
                    {write(racer.commits)}
                  </span>
                )}
              </span>
              <div data-lane className="min-h-0 w-full flex-1" />
            </div>
          ))}
          <div
            data-counter
            className="absolute end-0 bottom-0 font-black text-[color-mix(in_oklab,var(--ink)_18%,var(--ground))] text-[min(45cqb,38cqi)] leading-none tracking-tighter"
          >
            <p />
          </div>
        </div>
      ),
      play: (stage, { lanes, count, done }) =>
        stage.months(
          lanes,
          racers.map(({ months }) => months),
          STAR,
          (at, leader) => {
            count(month(at, "short"));
            lanes.forEach((lane, i) => {
              lane.parentElement?.toggleAttribute("data-leads", i === leader);
            });
          },
          done,
        ),
    };
  }

  function night(): Fact | null {
    if (!commits?.night) return null;
    const { day, time, repo, message } = commits.night;
    const told = words.night;
    const [hour, minute] = time.split(":").map(Number);
    const awake = ((hour + 2) % 24) * 60 + minute; // since 10 pm
    const clock = (late: number) => {
      const at = (22 * 60 + late) % 1440;
      const hour = Math.floor(at / 60);
      const shown =
        locale === "en" ? hour % 12 || 12 : String(hour).padStart(2, "0");
      return `${shown}:${String(at % 60).padStart(2, "0")}`;
    };
    // from 10 pm in nine ticks, the last one to the minute
    const ticks = Array.from({ length: 9 }, (_, tick) =>
      clock(tick < 8 ? Math.round((awake * tick) / 40) * 5 : awake),
    );
    const weekday = dateOf(day).getUTCDay();
    const name = { name: weekdayName(weekday) };
    const when = {
      day: weekday % 6 ? told.weekday(name) : told.weekend(name),
    };
    const said =
      message && message.length > 64
        ? `${message.slice(0, 60).trimEnd()}…`
        : message;
    const values = { repo: nameOf(repo), message: said ?? "" };
    return {
      id: "night",
      ground: NIGHT,
      ask: { title: told.ask },
      figure: ticks[8],
      answer: {
        small: true,
        title:
          awake < 2 * 60
            ? told.evening(when)
            : awake < 7 * 60
              ? told.small(when)
              : told.morning(when),
        text: said ? told.said(values) : told.where(values),
      },
      play: (stage, { done }) => stage.clock(ticks, day, NIGHT, done),
    };
  }

  function word(): Fact | null {
    if (!commits?.word) return null;
    const { word: said, letters, count, next } = commits.word;
    const told = words.word;
    const [second, third] = next;
    return {
      id: "word",
      ground: DELETED,
      ask: { title: told.ask },
      figure: said,
      answer: {
        small: true,
        title: told.title({ count: atLeast(count) }),
        text:
          letters === "FIX"
            ? told.fix
            : second?.count === count
              ? told.tied({ word: second.word })
              : third && told.next({ second: second.word, third: third.word }),
      },
      play: (stage, { done }) => stage.stamp(letters, DELETED, done),
    };
  }

  function feat(): Fact | null {
    if (!commits?.feat) return null;
    const { name, ai, commits: signed, of } = commits.feat;
    const told = words.feat;
    const values = { count: atLeast(signed) };
    return {
      id: "feat",
      ground: LINK,
      ask: { title: told.ask },
      answer: {
        title: told.title({ name: name.split(" ")[0] }),
        text: ai ? told.ai(values) : told.person(values),
      },
      page: (landed) => (
        <div aria-hidden className="m-auto flex size-full max-w-2xl gap-2">
          {[year.login, name].map((who) => (
            <div
              key={who}
              className="flex min-w-0 flex-1 flex-col items-center gap-3"
            >
              <div data-lane className="min-h-0 w-full flex-1" />
              <span className={`max-w-full truncate px-3 py-1 ${badge} ${lit}`}>
                {landed || who === year.login ? who : "?"}
              </span>
            </div>
          ))}
        </div>
      ),
      play: (stage, { from, lanes, done }) =>
        stage.duet(
          lanes,
          Math.min(0.92, Math.max(0.5, Math.sqrt(signed / of) * 1.35)),
          name === "Claude" ? "#d97757" : SPONSOR,
          from,
          LINK,
          done,
        ),
    };
  }

  return {
    biggest: biggest(),
    streak: streak(),
    weekday: weekday(),
    age: age(),
    projects: projects(),
    night: night(),
    word: word(),
    feat: feat(),
  };
}
