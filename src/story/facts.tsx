import type { CSSProperties, ReactNode } from "react";
import { confetti } from "@/beui/confetti";
import { type Locale, translations } from "@/i18n/generated";
import type { Commits } from "@/lib/commits";
import type { Habit } from "@/lib/pack";
import { petOf } from "@/lib/pet";
import {
  biggestDayOf,
  codeAgeOf,
  dateOf,
  streakOf,
  weekdayOf,
  type Year,
} from "@/lib/year";
import type { Badge } from "@/share/badge";
import { type Card, print } from "@/share/picture";
import type { Sticker } from "@/share/sticker";
import {
  DELETED,
  GRASS,
  INK,
  LAWN,
  LINK,
  MERGED,
  NIGHT,
  PAPER,
  SPONSOR,
  STAR,
  shadesOn,
  WARNING,
} from "./colors";
import { type Cell, cellsOf } from "./pets";
import type { Stage } from "./stage";
import type { Voice } from "./words";
import { type Bit, worldOf } from "./worlds";

/** Never 0% of something, and never 100% of almost everything. */
export const percent = (share: number) =>
  share > 0 && share < 0.005
    ? "<1%"
    : share >= 0.995 && share < 1
      ? ">99%"
      : `${Math.round(share * 100)}%`;

/** A value and what it is. */
type Row = [value: string, label: string];

/** One true thing about the year, on a screen of its own: first the question,
 *  while the squares work it out, then the answer. */
export type Fact = {
  id: Exclude<Card["id"], "start">;
  ground: string;
  ask: Voice;
  answer: Voice;
  /** What only the squares say, for those who can't see them. */
  figure?: string;
  /** The same thing said by the person, on the picture they post. It has the
   *  scene's colours unless it brings its own. */
  card: Omit<Card, "ground" | "ink" | "handle"> &
    Partial<Pick<Card, "ground" | "ink">>;
  /** Seconds the squares still move after the answer, before that picture. */
  after?: number;
  /** Its sticker on the card that sums the year up. */
  row?: Row;
  /** What the page shows among the squares. `data-lane` marks the boxes the
   *  squares fill, `data-counter` what `count` writes on. */
  page?: (landed: boolean) => ReactNode;
  /** What takes long to make, made while they read the screen before it. */
  prepare?: (stage: Stage) => void;
  play: (
    stage: Stage,
    on: {
      from: { x: number; y: number };
      lanes: Element[];
      count: (text: string, scale?: number) => void;
      /** Another card of the pack came to the front. */
      turned: (to: number) => void;
      done: () => void;
    },
  ) => void;
};

/** Splits a line at its last space, to be said in two. */
const inTwo = (text: string) => text.replace(/ (\S+)$/, "\n$1");

/** Breaks the long name of a repository, a person or a language where one of its
 *  words ends, nearest to its middle, and the halves too while they are long. */
export function breakName(name: string): string {
  const spots = [...name.matchAll(/[-_. ]|[a-z](?=[A-Z])/g)]
    .map(({ index }) => index + 1)
    .filter((spot) => spot > 2 && spot < name.length - 1);
  // in one word, it would be too small to read in one line
  if (!spots.length && name.length > 24) spots.push(Math.ceil(name.length / 2));
  if (name.length < 14 || !spots.length) return name;
  const far = (spot: number) => Math.abs(spot - name.length / 2);
  const spot = spots.reduce((a, b) => (far(b) < far(a) ? b : a));
  return [name.slice(0, spot).trimEnd(), name.slice(spot)]
    .map((half) => (half.length > 18 ? breakName(half) : half))
    .join("\n");
}

export const languageOf = (locale: Locale) =>
  locale === "pt" ? "pt-BR" : "en-US";

/** "3.5" and "5,742", but never "88.3". */
export function writer(language: string) {
  const digits = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  return (value: number) =>
    digits.format(value < 10 ? value : Math.round(value));
}

/** The words there is a joke for, as the squares spell them. */
const QUIPS = {
  fix: /^(HOT)?FIX(ED|ES|ING)?$|^(CORRIG|CORRECAO|CONSERT|ARRUM|AJUST)/,
  better: /^(IMPROV|ENHANC|POLISH|BETTER$|MELHOR|APRIMOR)/,
  refactor: /^(REFACT|REFATOR)/,
  test: /^TEST/,
  remove: /^(REMOV|DELET|CLEAN|LIMP|DROP)/,
  start: /^(INIT|INICI|FIRST$)/,
  docs: /^(DOCS?|README)$/,
  bug: /^(BUGS?|ERRORS?|ERROS?)$/,
  wip: /^WIP$/,
};

/** The trading card of each animal. */
const CARDS: Record<Habit["name"], string> = {
  ghost: "#57606a",
  chick: DELETED,
  bear: "#1b7c83",
  mouse: "#b04600",
  owl: LINK,
  rooster: WARNING,
  cat: MERGED,
  dog: LAWN,
  rabbit: GRASS,
  bee: "#54aeff",
  turtle: SPONSOR,
};

/** A name on the page, once the last scene has left it. The one that wins lights
 *  up. */
const badge =
  "land relative z-20 rounded-2xl font-bold transition-colors duration-200 [--late:300ms]";
const lit = "bg-(--ink) text-(--ground)";

/** What a year has to tell, null where it has nothing to say. `commits` can
 *  arrive later than the year, or never. */
export function factsOf(
  year: Year,
  commits: Commits | null,
  locale: Locale,
  /** The card of the pack the visitor turned to: it is the one they post. */
  front: number | null = null,
) {
  const { story: words, share: mine } = translations[locale];
  const labels = words.card;
  const language = languageOf(locale);
  const write = writer(language);
  /** "almost 8" for 7.7 and "more than 7" for 7.4, the way people say it. */
  const roughly = (value: number) => {
    const whole = Math.floor(value);
    const rest = value - whole;
    if (rest < 0.1) return write(whole);
    return rest < 0.6
      ? words.over({ count: write(whole) })
      : words.almost({ count: write(whole + 1) });
  };
  const date = (day: number, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, { ...options, timeZone: "UTC" }).format(
      dateOf(day),
    );
  const dayOf = (day: number) => date(day, { day: "numeric", month: "long" });
  // on a picture, "11 de dezembro" stays on one line
  const tied = (text: string) => text.replaceAll(" ", "\u00a0");
  const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
  // 4 January 2026 was a Sunday
  const weekdayName = (weekday: number, length: "long" | "narrow" = "long") =>
    date(3 + weekday, { weekday: length }).replace("-feira", "");
  const monthName = (
    month: number,
    length: "long" | "short" | "narrow" = "long",
  ) => date(month * 30.5 + 10, { month: length }).replace(".", "");
  /** "a Friday", "uma sexta", "um sábado". */
  const someWeekday = (day: number) => {
    const weekday = dateOf(day).getUTCDay();
    const { one, oneOfWeekend } = words.weekday;
    return (weekday % 6 ? one : oneOfWeekend)({ name: weekdayName(weekday) });
  };
  /** The owner only shows when two projects of the year have the same name. */
  const nameOf = (repo: string) => {
    const name = repo.slice(repo.indexOf("/") + 1);
    const twin = commits?.race?.some(
      (other) => other.repo !== repo && other.repo.endsWith(`/${name}`),
    );
    return twin ? repo : name;
  };
  // read from a part of the commits, a count is only a floor
  const partial = commits !== null && commits.read < commits.of;
  const atLeast = (count: number) =>
    partial ? words.least({ count: write(count) }) : write(count);
  // so how often says it better: once in how many. Null when it's nearly always
  const onceIn = (count: number) => {
    const of = partial ? Math.round(commits.read / count) : 0;
    return of > 1 ? String(of) : null;
  };
  const ofMine = (count: number) => {
    const of = onceIn(count);
    return of ? mine.often({ of }) : mine.counted({ count: atLeast(count) });
  };

  function biggest(): Fact | null {
    const found = biggestDayOf(year.days);
    if (!found) return null;
    const { day, count, times } = found;
    const told = words.biggest;
    const length = write(count).length;
    const why = told.answer({
      weekday: capital(someWeekday(day)),
      times: roughly(times),
    });
    const peak = commits?.peak;
    const where = () => {
      if (peak?.day !== day) return "";
      if (peak.hidden * 2 > count) return told.hidden;
      const repo = nameOf(peak.repo ?? "");
      if (peak.commits === count) return told.all({ repo });
      if (peak.commits > count * 0.9) return told.nearly({ repo });
      if (peak.commits * 3 >= count)
        return told.most({ repo, commits: write(peak.commits) });
      if (peak.repos < 3) return "";
      const repos = write(peak.repos);
      return told.spread({
        repos: peak.repos < 100 ? repos : words.least({ count: repos }),
      });
    };
    const values = {
      date: tied(dayOf(day)),
      count: write(count),
      times: roughly(times),
    };
    return {
      id: "biggest",
      ground: SPONSOR,
      ask: { title: told.ask },
      figure: write(count),
      row: [write(count), labels.biggest],
      card: {
        id: "biggest",
        title: mine.biggest.title,
        text: mine.biggest.text(values),
        figure: { kind: "giant", day, times },
        face: [write(count), mine.biggest.face],
        post: mine.biggest.post(values),
      },
      answer: {
        title: inTwo(dayOf(day)),
        text: `${why} ${where()}`.trim(),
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
            style={{ fontSize: `${60 / (0.7 * Math.max(2, length))}cqmin` }}
          />
          {told.unit}
        </div>
      ),
      play: (stage, { from, count: show, done }) =>
        stage.swell(
          day,
          times,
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
    const values = {
      days: String(length),
      first: tied(dayOf(first)),
      last: tied(dayOf(last)),
    };
    const { days } = values;
    return {
      id: "streak",
      ground: WARNING,
      ask: { title: told.ask },
      answer: alive
        ? { title: told.stands, text: told.since(values) }
        : { title: told.fell, text: told.from(values) },
      row: [days, labels.streak],
      after: alive ? undefined : 1.2, // what fell is still rolling
      card: {
        id: "streak",
        title: mine.streak.title(values),
        text: alive ? mine.streak.textAlive(values) : mine.streak.text(values),
        figure: { kind: "tower", first, length, stands: alive },
        post: alive ? mine.streak.postAlive(values) : mine.streak.post(values),
      },
      page: (landed) => (
        // the number stands high: the tower falls to its side of the floor, and
        // then the middle is free
        <div
          aria-hidden
          className="m-auto flex size-full max-w-2xl items-start"
        >
          <div
            data-counter
            className={`min-w-0 flex-1 pt-[6cqb] font-black leading-none tracking-tighter transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${landed && !alive ? "translate-x-[28.125%]" : ""}`}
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
    const low = Math.min(...totals);
    const values = {
      count: write(totals[best]),
      worked: String(weekends.worked),
      of: String(weekends.of),
      worst: capital(weekdayName(totals.indexOf(low))),
      low: write(low),
    };
    return {
      id: "weekday",
      ground: MERGED,
      ask: { title: told.ask },
      answer: {
        title: capital(title),
        text: !weekends.worked
          ? told.never(values)
          : weekends.worked / weekends.of > 0.85
            ? told.always(values)
            : (low ? told.some : told.nothing)(values),
      },
      row: [capital(title), labels.weekday],
      card: {
        id: "weekday",
        title: mine.weekday.title({ day: capital(title) }),
        text: mine.weekday.text(values),
        figure: { kind: "columns", totals, best },
        names: totals.map((_, at) => weekdayName(at, "narrow")),
        post: mine.weekday.post({ ...values, day: title }),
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
    const joke =
      age < 18
        ? told.minor
        : age < 25
          ? told.adult
          : age < 30
            ? told.grown
            : age < 38 // the web was proposed in March 1989
              ? told.sore
              : told.old;
    return {
      id: "age",
      ground: PAPER,
      ask: { title: told.ask },
      figure: String(age),
      answer: {
        small: true,
        title: told.title,
        text: `${joke} ${why}`,
      },
      row: [String(age), labels.age],
      card: {
        id: "age",
        ground: LAWN, // the only white one would be lost among the others
        ink: INK,
        quiet: true,
        title: mine.age.title({ age: String(age) }),
        text: `${joke} ${mine.age.text}`,
        figure: {
          kind: "cake",
          age: String(age),
          shares: year.languages.map((language) => language.share),
          colors: year.languages.map((language) => language.color),
        },
        post: mine.age.post({ age: String(age) }),
      },
      play: (stage, { done }) =>
        stage.candles(
          String(age),
          year.languages.map((language) => language.share),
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
    const values = {
      repo: nameOf(winner.repo),
      commits: write(winner.commits),
      month: monthName(since),
      before: before ? nameOf(before.repo) : "",
    };
    const sudden = winner.months[since] === winner.commits;
    const took = winner.commits * 2 > commits.of;
    // in alphabetical order, so the lanes don't give the answer away
    const racers = race.toSorted((a, b) =>
      nameOf(a.repo).localeCompare(nameOf(b.repo)),
    );
    return {
      id: "projects",
      ground: STAR,
      ask: { title: told.ask({ count: String(race.length) }) },
      answer: {
        title: breakName(values.repo),
        text: before
          ? (sudden ? told.overtook : told.passed)(values)
          : (sudden ? told.sudden : told.led)(values),
      },
      row: [values.repo, labels.project],
      card: {
        id: "projects",
        quiet: true,
        title: `${mine.projects.title}\n${breakName(values.repo)}`,
        // in January it won the year in the month the year began
        text: (sudden && since
          ? mine.projects.sudden
          : took
            ? mine.projects.took
            : mine.projects.text)(values),
        figure: { kind: "flag" },
        post: (took ? mine.projects.postTook : mine.projects.post)(values),
      },
      page: (landed) => (
        <div
          aria-hidden
          className="relative m-auto flex size-full max-w-5xl flex-col justify-center gap-3 text-start [@container_(max-height:20rem)]:gap-1"
        >
          <div
            data-counter
            // a low box has no room for a line of its own
            className={`self-end font-black text-[min(14cqb,3.5rem)] leading-none tracking-tight transition-opacity duration-300 [@container_(max-height:20rem)]:absolute [@container_(max-height:20rem)]:top-0 [@container_(max-height:20rem)]:text-2xl ${landed ? "opacity-0" : ""}`}
          >
            <p className="min-h-[1em]" />
          </div>
          {racers.map((racer) => (
            <div
              key={racer.repo}
              // where there is width the name goes beside the bar, which gets thicker
              className="group flex @3xl:max-h-24 min-h-0 max-h-32 flex-1 @3xl:flex-row flex-col items-start @3xl:gap-4 gap-1"
            >
              <span
                className={`wrap-anywhere @3xl:w-52 max-w-full @3xl:shrink-0 px-2.5 py-0.5 @3xl:text-base text-sm leading-tight ${badge} ${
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
              <div
                data-lane
                className="@3xl:h-full min-h-0 @3xl:w-auto w-full flex-1"
              />
            </div>
          ))}
        </div>
      ),
      play: (stage, { lanes, count, done }) =>
        stage.months(
          lanes,
          racers.map(({ months }) => months),
          STAR,
          (at, leader) => {
            count(monthName(at, "short"));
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
    const when = { day: someWeekday(day) };
    // a short one is funny at that hour, a long one is only long
    const said = message && message.length <= 40 ? message : null;
    const values = { repo: nameOf(repo), message: said ?? "" };
    const title =
      awake < 2 * 60
        ? told.evening(when)
        : awake < 7 * 60
          ? told.small(when)
          : told.morning(when);
    return {
      id: "night",
      ground: NIGHT,
      ask: { title: awake < 2 * 60 ? told.ask : told.bed },
      figure: ticks[8],
      answer: {
        small: true,
        title,
        text: said ? told.said(values) : told.where(values),
      },
      row: [
        // beside the other numbers, "5:22" alone could be anything
        locale === "en"
          ? `${ticks[8]} ${hour < 12 ? "a.m." : "p.m."}`
          : ticks[8],
        labels.night,
      ],
      card: {
        id: "night",
        figure: {
          kind: "digits",
          text: ticks[8],
          moon: Math.min(day, year.days.length - 1),
        },
        title,
        text: mine.night.text(values),
        post: mine.night.post({
          time: ticks[8],
          when: title.replace("\n", " "),
        }),
      },
      play: (stage, { done }) =>
        // tomorrow already began for whoever commits from Tokyo
        stage.clock(ticks, Math.min(day, year.days.length - 1), NIGHT, done),
    };
  }

  function word(): Fact | null {
    if (!commits?.word) return null;
    const { word: said, letters, count } = commits.word;
    const told = words.word;
    const of = onceIn(count);
    const quips = Object.keys(QUIPS) as (keyof typeof QUIPS)[];
    // "pedal", from somebody whose project is GuitarPedal
    const named =
      letters.length > 3 &&
      commits.race?.some(({ repo }) =>
        nameOf(repo).toUpperCase().includes(letters),
      );
    const quip =
      quips.find((name) => QUIPS[name].test(letters)) ??
      (named ? "name" : "any");
    return {
      id: "word",
      ground: DELETED,
      ask: { title: told.ask },
      figure: said,
      answer: {
        small: true,
        title: of ? told.often({ of }) : told.title({ count: atLeast(count) }),
        text: told.quip[quip],
      },
      row: [said, labels.word],
      card: {
        id: "word",
        figure: { kind: "blocks", word: said.toUpperCase() },
        title: mine.word.title,
        text: mine.word.text({ commits: ofMine(count) }),
        post: mine.word.post({ word: said, commits: ofMine(count) }),
      },
      play: (stage, { done }) => stage.stamp(letters, DELETED, done),
    };
  }

  function feat(): Fact | null {
    if (!commits?.feat) return null;
    const { name, ai, commits: signed, of: read } = commits.feat;
    const told = words.feat;
    const of = onceIn(signed);
    const [first] = name.split(" ");
    const size = Math.min(0.92, Math.max(0.5, Math.sqrt(signed / read) * 1.35));
    const color = name === "Claude" ? "#d97757" : SPONSOR;
    const values = { name: breakName(first), count: atLeast(signed) };
    return {
      id: "feat",
      ground: LINK,
      ask: { title: told.ask },
      answer: {
        title: told.title(values),
        text: `${of ? told.often({ of }) : told.signed(values)} ${ai ? told.ai : told.person}`,
      },
      row: [first, labels.feat],
      card: {
        id: "feat",
        figure: { kind: "duo", size, color },
        quiet: true,
        title: told.title(values),
        text: mine.feat.text({ commits: ofMine(signed) }),
        post: mine.feat.post({ name: first, commits: ofMine(signed) }),
      },
      page: (landed) => (
        <div aria-hidden className="m-auto flex size-full max-w-2xl gap-2">
          {[
            [year.login, 1],
            [name, size],
          ].map(([who, share]) => {
            // the lanes are as wide as they are big: no room is left over
            const side = `min(94%, 60cqb * ${share})`;
            return (
              <div
                key={who}
                className="flex min-w-0 flex-col items-center justify-end"
                style={{ flex: share }}
              >
                {/* over the head, where the pile doesn't reach: they hop */}
                <span
                  className={`wrap-anywhere max-w-full px-3 py-1 text-center leading-tight ${badge} ${lit}`}
                  style={{ marginBlockEnd: `calc(${side} * 0.32)` }}
                >
                  {landed || who === year.login ? who : "?"}
                </span>
                <div
                  data-lane
                  className="aspect-square shrink-0"
                  style={{ width: `calc(${side})` }}
                />
              </div>
            );
          })}
        </div>
      ),
      play: (stage, { from, lanes, done }) =>
        stage.duet(lanes, color, from, LINK, done),
    };
  }

  /** "fantasma", out of "um fantasma". */
  const bare = (name: string) =>
    capital(name.slice(Math.max(0, name.indexOf(" ") + 1)));

  function pack(): Fact | null {
    const race = commits?.race;
    if (!race) return null;
    const told = words.pack;
    const stickers = race.map((racer, at): Sticker => {
      const { habit, months, commits } = racer;
      const { name, seen = 0, count = 0, share = 0 } = habit;
      const part = percent(share);
      // the hours come from the commits read, the rest from them all
      const timed = name === "owl" || name === "rooster";
      const line =
        name === "turtle" && seen === months.length
          ? "turtleAlways"
          : name === "rabbit" && count === commits
            ? "rabbitOnce"
            : name === "bee" && seen === 1
              ? "beeOnce"
              : name;
      const most = Math.max(...months);
      return {
        name: nameOf(racer.repo),
        language: racer.language,
        color: racer.color,
        animal: bare(words.pet.name[name]),
        line: told.line[line]({
          commits: write(commits),
          month: monthName(habit.month ?? 0),
          count: write(count),
          seen: String(seen),
          of: String(months.length),
          share: timed && partial ? words.about({ share: part }) : part,
        }),
        cells: cellsOf(name, racer.color),
        ground: CARDS[name],
        months: Array.from({ length: 12 }, (_, month) => ({
          level: Math.ceil(((months[month] ?? 0) / most) * 4),
          letter: monthName(month, "narrow"),
        })),
        shiny: !at,
        handle: year.login,
        place: `${at + 1}/${race.length}`,
      };
    });
    const first = front ?? 0;
    const values = { count: String(race.length) };
    const { name } = race[first].habit;
    const { name: repo, line } = stickers[first];
    return {
      id: "pack",
      ground: NIGHT,
      ask: { title: told.ask },
      answer: { title: told.title(values), text: told.text },
      card: {
        id: "pack",
        figure: { kind: "hand", stickers, first },
        title: mine.pack.title[name],
        post: mine.pack.post({ repo, pet: words.pet.name[name], line }),
      },
      page: (landed) => (
        <div className="group relative flex size-full items-center justify-between">
          <div
            data-lane
            aria-hidden
            // as big as it goes: over the air the page leaves around its squares
            className="absolute inset-x-0 -top-2 mx-auto aspect-5/7 h-[calc(100%+1rem)] max-w-full select-none motion-safe:cursor-grab motion-safe:active:cursor-grabbing sm:-top-3 sm:h-[calc(100%+1.5rem)] short:-top-1 short:h-[calc(100%+0.5rem)]"
          />
          {landed &&
            [-1, 1].map((way) => (
              <button
                key={way}
                type="button"
                data-way={way}
                aria-label={way < 0 ? told.previous : told.next}
                className="key land relative z-20 hidden size-12 cursor-pointer place-items-center rounded-full bg-(--ink) text-(--ground) group-data-played:grid"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className={`size-6 fill-none stroke-[2.4] stroke-current ${way > 0 ? "-scale-x-100" : ""}`}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m14.5 6-6 6 6 6" />
                </svg>
              </button>
            ))}
          <output className="sr-only">
            {front !== null &&
              `${stickers[front].name}: ${stickers[front].animal}. ${stickers[front].line}`}
          </output>
          {/* it is all printed on the cards: this is for who can't see them, or
              has none */}
          <ul
            className={`absolute inset-0 m-auto flex h-fit max-w-lg flex-col gap-3 text-start group-data-played:sr-only ${landed ? "" : "invisible"}`}
          >
            {stickers.map(({ name, animal, line, shiny }) => (
              <li key={name} className="font-medium text-sm leading-snug">
                <strong
                  className="block font-black text-lg leading-tight"
                  style={{ color: shiny ? STAR : undefined }}
                >
                  {name}: {animal}
                </strong>
                {line}
              </li>
            ))}
          </ul>
        </div>
      ),
      play: (stage, { lanes, done, turned }) => {
        const [lane] = lanes;
        const page = lane.parentElement as HTMLElement;
        page.dataset.played = "";
        page.onclick = ({ target }) => {
          const button = (target as Element).closest<HTMLElement>("[data-way]");
          if (button) stage.flip(Number(button.dataset.way));
        };
        stage.unpack(lane, stickers, turned, done);
      },
    };
  }

  function pet():
    | (Fact & { cells: Cell[]; world: Bit[]; name: string })
    | null {
    const found = petOf(year, commits);
    if (!found) return null;
    const told = words.pet;
    const name = told.name[found.name];
    const [top] = year.languages;
    const share = percent(found.share ?? 0);
    // the hours come from the commits read, a repository's share from them all
    const timed = found.name === "owl" || found.name === "rooster";
    const values = {
      share: timed && partial ? words.about({ share }) : share,
      repo: nameOf(found.repo ?? ""),
      seen: String(found.seen),
      of: String(found.of),
    };
    const always = found.name === "turtle" && found.seen === found.of;
    const why = always ? told.everyMonth : told.text[found.name](values);
    const said = always ? why : mine.pet.text[found.name](values);
    const cells = cellsOf(found.name, top?.color ?? LAWN);
    return {
      cells,
      world: worldOf(found.name),
      name,
      id: "pet",
      ground: SPONSOR,
      ask: { title: commits?.race ? told.too : told.ask },
      answer: {
        title: inTwo(told.answer({ pet: name })),
        text: why,
      },
      row: [bare(name), labels.pet],
      card: {
        id: "pet",
        figure: { kind: "animal", cells },
        quiet: true,
        title: inTwo(mine.pet.title({ pet: name })),
        text: said,
        post: mine.pet.post({ pet: name, why: said }),
      },
      play: (stage, { done }) => stage.creature(cells, done),
    };
  }

  const told = {
    biggest: biggest(),
    streak: streak(),
    weekday: weekday(),
    age: age(),
    projects: projects(),
    night: night(),
    word: word(),
    feat: feat(),
    pack: pack(),
    pet: pet(),
  };

  /** Everything on one card, the six best lines of it at most. */
  function finale(): Fact | null {
    if (!told.pet) return null; // a year with nothing in it
    const { cells, world, name: pet } = told.pet;
    const total = write(year.total);
    const [top] = year.languages;
    // each in the colours of its screen
    const sticker = (fact: Fact | null): Badge[] =>
      fact?.row
        ? [
            {
              id: fact.card.id,
              value: fact.row[0],
              label: fact.row[1],
              color: fact.card.ground ?? fact.ground,
            },
          ]
        : [];
    const one = year.total === 1;
    const badges: Badge[] = [
      {
        id: "number",
        value: total,
        label: one ? labels.one : labels.total,
        color: LAWN,
      },
      ...sticker(told.streak),
      ...sticker(told.projects),
    ];
    if (top)
      badges.push({
        id: "languages",
        value: top.name,
        label: labels.language,
        color: top.color,
      });
    const { night, word, feat, weekday, biggest, age } = told;
    badges.push(...[night, word, feat, weekday, biggest, age].flatMap(sticker));
    badges.splice(6);
    const card = {
      id: "card" as const,
      title: mine.card.title,
      ground: NIGHT,
      ink: PAPER,
      sheet: {
        badges,
        pet: cells,
        world,
        window: SPONSOR,
        // a shade up: they are small there, and what lights the card
        shades: [...shadesOn(NIGHT).filter((_, i) => i !== 1), "#a5f0b4"],
        levels: year.levels,
      },
      post: (one ? mine.card.postOne : mine.card.post)({ total, pet }),
    };
    const printed = () => print({ ...card, handle: year.login });
    return {
      id: "card",
      ground: LAWN,
      ask: { title: labels.making },
      answer: { title: labels.title },
      card,
      page: (landed) => (
        <div className="finale group relative flex size-full">
          <div
            data-lane
            aria-hidden
            className="absolute inset-0 m-auto aspect-9/16 h-full max-w-full select-none group-data-played:cursor-grab group-data-played:active:cursor-grabbing"
          />
          {/* the squares have it all printed on the card: this is for who can't
              see them, or has none */}
          <dl
            className={`m-auto grid w-full max-w-lg grid-cols-2 gap-x-5 gap-y-2.5 text-start group-data-played:sr-only sm:gap-y-6 short:gap-y-1.5 ${landed ? "" : "invisible"}`}
          >
            {[...badges, ...sticker(told.pet)].map(({ value, label }, i) => (
              <div
                key={label}
                className={`flex flex-col-reverse ${landed ? "land" : ""}`}
                style={{ "--late": `${i * 80}ms` } as CSSProperties}
              >
                <dt className="font-medium text-sm leading-tight">{label}</dt>
                <dd
                  className={`wrap-anywhere font-black leading-tight tracking-tight ${value.length > 14 ? "text-lg" : "text-[1.75rem]"}`}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ),
      prepare: (stage) => stage.prepare(printed, cells),
      play: (stage, { lanes, done }) => {
        const [lane] = lanes;
        lane.parentElement?.toggleAttribute("data-played", true);
        stage.finale(lane, printed, cells, () => {
          const { left, top, width } = lane.getBoundingClientRect();
          // none as dark as the title under it
          confetti(left + width / 2, top + 80, [PAPER, SPONSOR, STAR, LINK]);
          done();
        });
      },
    };
  }

  return { ...told, finale: finale() };
}
