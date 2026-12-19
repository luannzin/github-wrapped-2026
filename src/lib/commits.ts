// The facts read from the commits themselves: public repositories only, and only
// what this person wrote. Pure, like the year.

import type { Habit } from "./pack";
import { YEAR } from "./year";

export type Commit = {
  repo: string;
  /** The author's own clock: `2026-12-11T04:50:00-03:00`. */
  date: string;
  /** Made by a button on github.com. Whoever merged a pull request pressed it, at
   *  any hour, and it still carries its author's clock. */
  web: boolean;
  subject: string;
  merge: boolean;
  /** Who else signed it. The emails stay on the server. */
  others: { name: string; email: string; login: string | null }[];
};

type Head = {
  /** `owner/name` */
  repo: string;
  /** Its main language, and that language's colour. */
  language: string | null;
  color: string;
  commits: number;
  /** The month it was created in, from 0. Null when it is older than the year. */
  born: number | null;
};

export type Racer = Head & {
  /** From January to the current month. */
  months: number[];
};

export type Night = {
  day: number;
  /** `04:50`, on the person's own clock. */
  time: string;
  repo: string;
  /** Null when it isn't something to put on a screen. */
  message: string | null;
};

export type Word = {
  /** As they write it. */
  word: string;
  /** 2 to 10 letters A to Z, for the squares to spell. */
  letters: string;
  /** In how many commits. */
  count: number;
};

export type Feat = {
  name: string;
  login: string | null;
  ai: boolean;
  /** Commits they signed, out of how many were read. */
  commits: number;
  of: number;
};

/** Where the year's biggest day went. */
export type Peak = {
  day: number;
  /** The public repository that got most commits that day. */
  repo: string | null;
  commits: number;
  /** How many of them got any: 100 is as far as GitHub counts. */
  repos: number;
  /** How much of the day nobody else can see. */
  hidden: number;
};

export type Commits = {
  /** Commits the facts below were read from, out of the year's public ones. The
   *  race counts them all. */
  read: number;
  of: number;
  race: (Racer & { habit: Habit })[] | null;
  /** Commits per hour of the person's day. */
  hours: number[] | null;
  peak: Peak | null;
  night: Night | null;
  word: Word | null;
  feat: Feat | null;
};

/** Which commits to read when there isn't quota for all of them: eight pages of
 *  a hundred. A repository's second page is worth half its first, so a giant
 *  doesn't hide the rest, and its pages are spread over its whole year. */
export function pagesOf<T extends Pick<Head, "repo" | "commits">>(
  heads: T[],
): { head: T; skip: number }[] {
  const pages = heads
    .flatMap((head) =>
      Array.from({ length: Math.ceil(head.commits / 100) }, (_, turn) => ({
        head,
        turn,
        worth: Math.min(100, head.commits - turn * 100) / (turn + 1),
      })),
    )
    .sort((a, b) => b.worth - a.worth)
    .slice(0, 8);
  return pages.map(({ head, turn }) => {
    const turns = pages.filter((page) => page.head === head).length;
    const all = Math.ceil(head.commits / 100);
    return { head, skip: Math.floor((turn * all) / turns) * 100 };
  });
}

/** The five with most commits. Null when there's nobody to race against. */
export function raceOf(
  heads: Head[],
  months: Map<string, number>[],
): Racer[] | null {
  const racers = heads
    .map(({ repo, language, color, born }) => {
      const own = months.map((month) => month.get(repo) ?? 0);
      const commits = own.reduce((sum, count) => sum + count, 0);
      return { repo, language, color, born, commits, months: own };
    })
    .filter(({ commits }) => commits > 0)
    .sort((a, b) => b.commits - a.commits)
    .slice(0, 5);
  return racers.length > 1 ? racers : null;
}

// A commit made by a server or a container says UTC, and that's nobody's 3 am.
// UTC is only believed from somebody whose own clock is an hour away from it.
function onTheirClock(all: Commit[]): Commit[] {
  const commits = all.filter(({ web }) => !web);
  const zones = commits
    .map(({ date }) => date.slice(19))
    .filter((zone) => zone !== "Z");
  const near = zones.filter((zone) => Math.abs(Number.parseInt(zone, 10)) < 2);
  const utc = near.length * 2 > zones.length;
  return commits.filter(({ date }) => utc || !date.endsWith("Z"));
}

/** Null under ten commits: that's not a routine. */
export function hoursOf(commits: Commit[]): number[] | null {
  const timed = onTheirClock(commits);
  if (timed.length < 10) return null;
  const hours = Array<number>(24).fill(0);
  for (const { date } of timed) hours[Number(date.slice(11, 13))]++;
  return hours;
}

/** The commit made deepest in a night, from 10 pm to 6 am. From 4 am on it only
 *  counts if they had committed in the last four hours: otherwise they slept,
 *  and that's an early morning. */
export function nightOf(commits: Commit[]): Night | null {
  const minute = ({ date }: Commit) =>
    Date.parse(`${date.slice(0, 16)}Z`) / 6e4;
  let awake = Number.NEGATIVE_INFINITY;
  let deepest = 0;
  let latest: Commit | null = null;
  for (const commit of onTheirClock(commits).sort(
    (a, b) => minute(a) - minute(b),
  )) {
    const depth = (minute(commit) + 2 * 60) % 1440; // since 10 pm
    if (depth >= 8 * 60) continue;
    if (depth >= 6 * 60 && minute(commit) - awake > 4 * 60) continue;
    awake = minute(commit);
    if (depth < deepest) continue;
    deepest = depth;
    latest = commit;
  }
  if (!latest) return null;
  const { date, repo, subject } = latest;
  return {
    day: (Date.parse(date.slice(0, 10)) - Date.UTC(YEAR, 0, 1)) / 864e5,
    time: date.slice(11, 16),
    repo,
    message: sayable(subject),
  };
}

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Links, emails, hashes, long numbers, and keys: by their first letters, or long
// with digits and both cases.
const SECRET = [
  /:\/\/|www\.|\w\.(com|org|net|io|dev|app|ai|co|br|ly|gg|me|sh|xyz)\//i,
  /\S@[\w-]+\.[a-z]/i,
  /\b[\da-f]{16,}\b|\d{9,}/i,
  /\b((sk|pk|rk|xox[abp])[-_]\w|gh[opsu]_|github_pat|AKIA|AIza|eyJ)/,
  /(?=[\w-]*\d)(?=[\w-]*[a-z])(?=[\w-]*[A-Z])[\w-]{20,}/,
  /(password|passwd|senha|secret|token|api.?key)\s*[:=]/i,
];

// Slurs, and swearing at somebody. Swearing at the code is fine.
const CRUEL =
  /\b(nigg|faggot|fags?\b|retard|trann(y|ies)\b|kikes?\b|spics?\b|chinks?\b|gooks?\b|coons?\b|dykes?\b|whor|sluts?\b|cunt|bitch|bastard|asshole|dumbass|moron|idiot|imbeci|kys\b|kill yourself|(fuck|screw) (you|u|off|him|her|them)\b|viad(o|inho|agem)|bichas?\b|traveco|sapatao|crioul|put[ao]s?\b|vadia|arrombad|cuz(ao|oes)|cornos?\b|otari[oa]|babaca|fdp\b|vsf\b|vtnc|filh[oa]s? da put|(se|te|vai) fod|tomar no cu)/;

/** A text somebody else wrote, if it can go on a screen. */
export function sayable(text: string): string | null {
  // invisible characters, and the ones that turn the line around
  const seen = text
    .replace(/[\p{Cc}\u200b\u202a-\u202e\u2066-\u2069]/gu, "")
    .trim();
  const hidden =
    SECRET.some((secret) => secret.test(seen)) || CRUEL.test(plain(seen));
  return hidden ? null : seen || null;
}

// What glues a sentence in English and in Portuguese, and what glues a commit:
// half of GitHub would win with "add" or "update".
const STOP = new Set(
  "a an the and or but nor of to in on at by for from with without into onto over under up down out off as than then so if when while where which who what how why that this these those it its is are was were be been being am do does did done has have had having not no dont can cant could should would will wont may might must let lets i im me my we us our you your he she they them their there here all any each every some one two more most less only also just very too now still via per vs etc instead after before between about again against because during until through add adds added adding update updates updated updating use uses used using make makes set new closes ref refs o os um uma uns umas e ou mas de da dos das em na nos nas ao aos por pelo pela pra para com sem sob sobre entre ate apos que se quando como onde qual quem eu tu ele ela voce eles elas meu minha teu tua seu sua seus suas esse essa este esta isso isto aquele foi era ser sao estao ta tem tinha ter nao sim ja mais menos muito tambem agora ainda cada todo toda todos todas adiciona adicionar adicionado adicionada adicionando atualiza atualizar atualizado atualizada usa usar usando novo nova".split(
    " ",
  ),
);

/** The word in most of their commit subjects. Merges, bumps and releases don't
 *  count, and neither does anything that looks like code. A label such as
 *  `feat(ui):` is a form to fill in, but "fix" is said, label or not. Null when
 *  the squares can't spell the one that won: the second isn't the answer. */
export function wordOf(commits: Commit[]): Word | null {
  const said = new Map<string, { word: string; count: number }>();
  for (const { subject, merge } of commits) {
    if (merge || /^(chore(\(.*?\))?: )?(merge|bump|release) /i.test(subject))
      continue;
    const words = subject
      .replace(/^(\w+)(\(.*?\))?!?:/, (_, label) =>
        /^(fix|hotfix|wip|oops|revert)$/i.test(label) ? `${label} ` : "",
      )
      .replace(/`.*?`|["“].*?["”]|:\w+:/g, "")
      .replace(/['’]/g, "")
      .split(/[\s/]+/)
      .map((word) => word.replace(/^\P{L}+|\P{L}+$/gu, ""))
      .filter((word) => !/\p{Ll}\p{Lu}/u.test(word));
    const keys = new Map(words.map((word) => [plain(word), word]));
    for (const [key, word] of keys) {
      if (!/^\p{L}{2,}$/u.test(key) || STOP.has(key) || CRUEL.test(key))
        continue;
      const entry = said.get(key) ?? { word: word.toLowerCase(), count: 0 };
      entry.count++;
      said.set(key, entry);
    }
  }
  const [first] = [...said].sort((a, b) => b[1].count - a[1].count);
  if (!first || first[1].count < 3 || !/^[a-z]{2,10}$/.test(first[0]))
    return null;
  return { ...first[1], letters: first[0].toUpperCase() };
}

// The addresses and handles each one signs with, whatever the version in its
// name. Never the name alone: a person can be called Claude too.
const AIS: [string, RegExp][] = [
  ["Claude", /^(noreply|claude)@anthropic\.com$|\bclaude\[bot\]|^claude$/i],
  ["Copilot", /\bcopilot(@|[\w-]*\[bot\])/i],
  ["Cursor", /^cursoragent|\bcursor\[bot\]/i],
  ["Codex", /^(noreply|codex)@openai\.com$|codex[\w-]*\[bot\]|^codex$/i],
  ["Gemini", /\bgemini[\w-]*\[bot\]|^gemini(-cli)?@/i],
  ["Jules", /google-labs-jules/i],
  ["Devin", /devin-ai-integration/i],
  ["Aider", /@aider\.chat$/i],
  ["Amp", /@ampcode\.com$/i],
  ["OpenCode", /@opencode\.ai$/i],
];

const BOT = /\[bot\]|\bbot@|^(noreply|action|github-actions)@github\.com$/i;

/** Who signed most commits with them. Null when nobody did it twice. */
export function featOf(commits: Commit[]): Feat | null {
  const found = new Map<string, Omit<Feat, "of">>();
  for (const { others } of commits) {
    const here = new Map<string, Omit<Feat, "of" | "commits">>();
    for (const { name, email, login } of others) {
      const ai = AIS.find(
        ([, sign]) => sign.test(email) || (login && sign.test(login)),
      )?.[0];
      const shown = sayable(name) ?? login;
      if (ai) here.set(ai, { name: ai, login: null, ai: true });
      else if (shown && !BOT.test(email))
        here.set(login ?? shown, { name: shown, login, ai: false });
    }
    for (const [key, who] of here) {
      const entry = found.get(key) ?? { ...who, commits: 0 };
      entry.commits++;
      found.set(key, entry);
    }
  }
  const [first] = [...found.values()].sort((a, b) => b.commits - a.commits);
  if (!first || first.commits < 2) return null;
  return { ...first, of: commits.length };
}
