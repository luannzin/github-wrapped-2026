"use client";

import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValue,
} from "motion/react";
import { usePathname } from "next/navigation";
import {
  type CSSProperties,
  Fragment,
  type MouseEvent,
  type SubmitEvent,
  startTransition,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { confetti } from "@/beui/confetti";
import { drain, HoldButton } from "@/beui/hold-button";
import { MuteToggle } from "@/beui/mute-toggle";
import { NumberTicker } from "@/beui/number-ticker";
import { type Locale, translations, updateLocale } from "@/i18n/generated";
import type { Commits } from "@/lib/commits";
import {
  dateOf,
  daysSoFar,
  HANDLE,
  localDate,
  totalOf,
  type Year,
} from "@/lib/year";
import type { Finish } from "@/share/finish";
import { oops } from "@/share/oops";
import type { Card } from "@/share/picture";
import type { Reel, Screen } from "@/share/reel";
import { Share } from "@/share/share";
import { ShareYear } from "@/share/year";
import { Language } from "@/story/language";
import { GRASS, INK, inkOn, LAWN, NIGHT, PAPER, shadesOn } from "./colors";
import {
  breakName,
  type Fact,
  factsOf,
  languageOf,
  percent,
  writer,
} from "./facts";
import { createSound, type Sound } from "./sound";
import type { Stage } from "./stage";
import { Steps } from "./steps";
import { LEAVE, type Voice, Words } from "./words";

type Scene =
  | "door"
  | "counting"
  | "missing"
  | "busy"
  | "graph"
  | "hold"
  | "number"
  | "fact"
  | "guess"
  | "race"
  | "winner";

type Ground = { id: number; color: string; x: number; y: number };

/** Lets TypeScript break as Type/Script on a narrow button. */
const breakable = (name: string) =>
  name.replace(/([a-z])([A-Z])/g, "$1\u200b$2");

/** Where a click happened. One made by a key has no place: its button does. */
function spotOf(event: MouseEvent) {
  if (event.detail) return { x: event.clientX, y: event.clientY };
  const box = (event.target as Element).getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

const onButton = (event: { target: EventTarget | null }) =>
  (event.target as Element).closest("button:enabled") !== null;

export function Story({
  locale: given,
  signed: back = false, // `signed` is already a function in here
}: {
  locale: Locale;
  /** Back from signing in with GitHub: the year is theirs, private too. */
  signed?: boolean;
}) {
  // The one the browser asked for, until they pick the other. The cookie keeps
  // it for the next page, and for the picture of the link.
  const [locale, setLocale] = useState(given);
  const spoken = useRef(locale);
  const spot = useRef({ x: 0, y: 0 });
  const { story: words, share: mine } = translations[locale];
  const asked = usePathname().slice(1); // the address is the handle
  const [scene, setScene] = useState<Scene>(asked ? "counting" : "door");
  // The link had a handle in it, so the year on screen can be a friend's
  const [linked, setLinked] = useState(asked !== "" && !back);
  // whose year their own token reads, until it has
  const own = useRef(back ? asked.toLowerCase() : "");
  const [handle, setHandle] = useState(asked);
  const [leaving, setLeaving] = useState(false); // off to GitHub to sign in
  // the visitor's days, even past their midnight
  const [count] = useState(() => daysSoFar(localDate()));
  const [attempt, setAttempt] = useState(0);
  const [year, setYear] = useState<Year | null>(null);
  const [commits, setCommits] = useState<Commits | null>(null);
  const [grounds, setGrounds] = useState<Ground[]>([
    { id: 0, color: asked ? PAPER : LAWN, x: 0, y: 0 },
  ]);
  const [late, setLate] = useState(false);
  const [charging, setCharging] = useState<"no" | "yes" | "full" | "early">(
    "no",
  );
  const [landed, setLanded] = useState(false);
  const [told, setTold] = useState(-1); // the chapter on screen, after the number
  const [front, setFront] = useState<number | null>(null); // of the pack, once turned
  const [sent, setSent] = useState(""); // the screen the address asked for
  const [guess, setGuess] = useState(0);
  const [muted, setMuted] = useState(false);
  // "none": no WebGL here, so the story is told in words alone
  const [squares, setSquares] = useState<"coming" | "here" | "none">("coming");
  const level = useMotionValue(0); // of the liquid in the hold button
  const [reel, setReel] = useState<Reel | null>(null); // the film of it all
  const reeling = useRef<AbortController | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null); // of every poster, once chosen

  const canvas = useRef<HTMLCanvasElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const scores = useRef<(HTMLSpanElement | null)[]>([]);
  const tally = useRef<HTMLParagraphElement>(null);
  const day = useRef<HTMLParagraphElement>(null);
  const stage = useRef<Stage | null>(null);
  const sound = useRef<Sound | null>(null);
  const closing = useRef(false); // too late for the commits to change the story
  const arrived = useRef<Commits | null>(null); // what they say, for when it isn't
  const landing = useRef(0); // the beat between the number and its buttons

  const language = languageOf(locale);
  const write = writer(language);
  const dates = new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

  const ground = grounds[grounds.length - 1].color;
  const ink = inkOn(ground);
  const languages = year?.languages ?? [];
  // in alphabetical order, so the lanes don't give the answer away
  const runners = languages.toSorted((a, b) => a.name.localeCompare(b.name));
  const winner = languages[0];
  const facts = year && factsOf(year, commits, locale, front);
  // "languages" is a chapter of three scenes: the guess, the race, the winner.
  // What the commits tell comes late: they can arrive with the story running.
  const chapters = (
    facts
      ? [
          facts.biggest,
          facts.streak,
          facts.weekday,
          languages.length > 1 && "languages",
          facts.age,
          facts.projects,
          facts.night,
          facts.word,
          facts.feat,
          facts.pack,
          facts.pet,
          facts.finale,
        ]
      : []
  ).filter((chapter): chapter is Fact | "languages" => Boolean(chapter));
  const chapter = chapters[told];
  const fact = scene === "fact" && typeof chapter === "object" ? chapter : null;

  /** The boxes of the page that the squares fill, one for each group. */
  const lanes = () => [
    ...(slot.current?.querySelectorAll("[data-lane]") ?? []),
  ];

  /** The next ground pours in from a point, the middle of the screen if none. */
  function flood(
    color: string,
    x = window.innerWidth / 2,
    y = window.innerHeight / 2,
  ) {
    sound.current?.wave();
    setGrounds((all) => [
      ...all.slice(-1),
      { id: all[all.length - 1].id + 1, color, x, y },
    ]);
  }

  useEffect(() => {
    // Never true in an effect, but it keeps the engine out of the server's bundle
    if (typeof window === "undefined") return;
    let gone = false;
    let made: Stage | undefined;
    const noise = createSound();
    sound.current = noise;
    // The words come first: three.js and the physics are the heavy part
    import("./stage")
      .then(({ createStage }) => {
        if (!canvas.current || gone) return;
        made = createStage(canvas.current, {
          count,
          calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
          sound: noise,
        });
        stage.current = made;
        setSquares("here");
      })
      .catch((error) => {
        oops("stage", error);
        if (!gone) setSquares("none");
      });
    return () => {
      gone = true;
      stage.current = null;
      made?.destroy();
      noise.destroy();
    };
  }, [count]);

  const open = useEffectEvent(async (wanted: string, signal: AbortSignal) => {
    await null; // out of the effect: the squares need the new scene's boxes now
    if (signal.aborted) return;
    setYear(null);
    setCommits(null);
    setLate(false);
    setReel(null);
    reeling.current?.abort();
    reeling.current = null;
    closing.current = false;
    arrived.current = null;
    if (!wanted) {
      if (ground !== LAWN) flood(LAWN);
      setScene("door");
      return stage.current?.rain();
    }
    flushSync(() => {
      if (ground !== PAPER) flood(PAPER);
      setHandle(wanted);
      setScene("counting");
    });
    if (slot.current) stage.current?.empty(slot.current);
    const slow = setTimeout(() => setLate(true), 3500);
    // For the CDN, /Ana and /ana are two answers
    const same = wanted.toLowerCase();
    const from = (what: "year" | "commits") =>
      own.current === same ? `/api/mine/${what}` : `/api/${what}/${same}`;
    // Nobody waits for the commits. Without them the story is only shorter.
    const reading = fetch(from("commits"), { signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((read: Commits | null) => {
        arrived.current = read;
        if (!closing.current) setCommits(read);
      })
      .catch(() => {});
    const answer = await fetch(from("year"), { signal })
      .then(async (response) =>
        response.ok ? ((await response.json()) as Year) : response.status,
      )
      .catch(() => 0);
    clearTimeout(slow);
    if (signal.aborted) return;
    if (own.current) {
      // read once: the token is gone in minutes, so another try reads the
      // public year, and the address is a link again
      own.current = "";
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.hash,
      );
    }
    if (typeof answer === "number") {
      stage.current?.collapse(window.innerWidth / 2, window.innerHeight / 2);
      return setScene(answer === 404 ? "missing" : "busy");
    }
    // a day that began after the page opened has no square to tell it
    const days = answer.days.slice(0, count);
    const found = { ...answer, days, total: totalOf(days) };
    setYear(found);
    const screen = window.location.hash.slice(1);
    const show = () => {
      setScene("graph");
      // that screen can be one that only the commits tell
      if (screen) void reading.then(() => setSent(screen));
    };
    if (stage.current) stage.current.fill(found, show);
    else show();
  });

  /** The code on a computer's panel sends the phone to the screen it was on, and
   *  whoever pointed the phone there is the person themself. */
  const arrive = useEffectEvent(async () => {
    await null; // out of the effect, like `open`
    window.history.replaceState(null, "", window.location.pathname);
    if (scene !== "graph") return; // they went ahead on their own
    setLinked(false);
    replay(sent);
  });
  useEffect(() => {
    if (sent) void arrive();
  }, [sent]);

  // Back from GitHub with the browser's own button: the door as it was, open
  useEffect(() => {
    const back = (event: PageTransitionEvent) =>
      event.persisted && setLeaving(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  // A tap makes the scene hurry, and so does a key that has no button to press
  const running = scene === "race" || (scene === "fact" && !landed);
  const hurry = () => stage.current?.pace(4);
  useEffect(() => {
    if (!running) return;
    const press = (event: KeyboardEvent) => {
      if (![" ", "Enter"].includes(event.key) || onButton(event)) return;
      event.preventDefault(); // with the page zoomed in, a space also scrolls it
      stage.current?.pace(4);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [running]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` asks again
  useEffect(() => {
    if (squares === "coming") return;
    const trip = new AbortController();
    void open(asked, trip.signal);
    return () => trip.abort();
  }, [asked, squares, attempt]);

  const go = (to: string) => window.history.pushState(null, "", `/${to}`);

  function enter(event: SubmitEvent) {
    event.preventDefault();
    const wanted = handle.trim().replace(/^@/, "");
    if (HANDLE.test(wanted)) go(wanted);
    else setScene("missing");
  }

  /** To GitHub and back to their own year, private repositories in it too. */
  async function signIn() {
    sound.current?.type();
    setLeaving(true); // the lock stays open until GitHub's page comes
    const sent = await import("better-auth/client")
      .then(({ createAuthClient }) =>
        createAuthClient().signIn.social({
          provider: "github",
          callbackURL: "/api/mine",
          errorCallbackURL: "/",
        }),
      )
      .catch(() => null);
    // no way to GitHub (offline, or the server can't sign in): try again
    if (!sent?.data) setLeaving(false);
  }

  function knock(event: MouseEvent) {
    if (!year?.total) return burst(); // nobody holds a button to count to zero
    const { x, y } = spotOf(event);
    stage.current?.collapse(x, y);
    level.jump(0);
    // the words change after the frame of the knock, which the squares own
    startTransition(() => {
      setCharging("no");
      setScene("hold");
    });
  }

  function press() {
    if (!slot.current || !year || charging === "yes" || charging === "full")
      return;
    if (!stage.current) return burst();
    level.stop(); // still draining from a hold that ended early
    flushSync(() => setCharging("yes")); // the ball goes where there is room now
    let sum = 0;
    let counted = 0;
    stage.current.charge({
      onDay(last) {
        while (counted <= last) sum += year.days[counted++] ?? 0;
        if (!tally.current || !day.current) return;
        tally.current.textContent = write(sum);
        tally.current.style.setProperty(
          "font-stretch",
          `${75 + (50 * last) / count}%`,
        );
        day.current.textContent = dates.format(dateOf(last));
      },
      onProgress: (progress) => level.set(progress),
      onFull: () => setCharging("full"),
      onBurst: burst,
    });
  }

  function lift() {
    if (charging === "full") burst();
    else if (charging === "yes") {
      stage.current?.drop();
      drain(level);
      setCharging("early");
    }
  }

  function burst() {
    if (!slot.current || !year) return;
    const { left, top, width, height } = slot.current.getBoundingClientRect();
    flushSync(() => {
      flood(GRASS, left + width / 2, top + height / 2);
      setCharging("no");
      setLanded(false);
      setTold(-1);
      setScene("number");
    });
    // a beat late: the finger that lets go must not press the next button too
    const land = () => {
      landing.current = window.setTimeout(() => setLanded(true), 400);
    };
    if (stage.current) stage.current.burst(write(year.total), land);
    else land();
  }

  /** To a chapter, from where the visitor tapped. The number comes before all of
   *  them, and after the last one there is somebody else's year. */
  function visit(at: number, from: { x: number; y: number }) {
    clearTimeout(landing.current); // it would give the answer of the next screen
    const next = chapters[at];
    // the chapters the commits bring come after every one but these two
    closing.current = !!next && (next === facts?.pet || next === facts?.finale);
    if (!closing.current) setCommits(arrived.current);
    if (at < 0) return burst();
    if (!next) return again();
    if (next === "languages") {
      flood(NIGHT, from.x, from.y);
      stage.current?.collapse(from.x, from.y, NIGHT, 0.7); // below the question
      setTold(at);
      return setScene("guess");
    }
    // the squares fill the boxes of the new page: it has to be there first
    flushSync(() => {
      flood(next.ground, from.x, from.y);
      setLanded(false);
      setTold(at);
      setFront(null);
      setScene("fact");
    });
    const done = () => {
      setLanded(true);
      if (!stage.current) return;
      stage.current.pace(1);
      const after = chapters[at + 1];
      if (typeof after === "object") after.prepare?.(stage.current);
    };
    if (!stage.current) return done();
    const counter = slot.current?.querySelector<HTMLElement>("[data-counter]");
    next.play(stage.current, {
      from,
      lanes: lanes(),
      count(text, scale = 1) {
        if (!counter?.firstElementChild) return;
        counter.firstElementChild.textContent = text;
        counter.style.scale = String(scale);
      },
      turned: setFront,
      done,
    });
  }

  /** To a screen by its name. The number isn't a chapter, and comes before all. */
  function replay(id: string) {
    visit(
      chapters.findIndex(
        (chapter) =>
          (typeof chapter === "string" ? chapter : chapter.id) === id,
      ),
      { x: window.innerWidth / 2, y: window.innerHeight / 2 },
    );
  }

  function bet(choice: number) {
    const first = runners.indexOf(winner);
    // the towers are built to fit the page as it is during the race
    flushSync(() => {
      setGuess(choice);
      setScene("race");
    });
    const finish = () => {
      const lane = lanes()[first]?.getBoundingClientRect();
      const { color } = winner;
      flushSync(() => {
        flood(color, lane && lane.left + lane.width / 2, lane?.bottom);
        setScene("winner");
      });
      stage.current?.crown(first, color);
      const block = slot.current?.getBoundingClientRect();
      if (choice === first && block)
        // as the winner's block lands
        setTimeout(
          () =>
            confetti(block.left + block.width / 2, block.top, [
              inkOn(color),
              PAPER,
              LAWN,
              "#ffd84d",
            ]),
          600,
        );
    };
    if (!stage.current) return finish();
    stage.current.race(
      lanes(),
      runners.map((runner) => runner.share),
      runners.map((runner) => runner.color),
      (tower, done) => {
        const score = scores.current[tower];
        if (score) score.textContent = percent(runners[tower].share * done);
      },
      finish,
    );
  }

  const counting = charging === "yes" || charging === "full";

  /** Is the number a lot? That's how many a day, next to the only fair ruler: the
   *  same person a year ago. */
  function measured(year: Year) {
    return year.total
      ? `${often(year, words.number)} ${compared(year)}`.trim()
      : words.number.none;
  }
  type Pace = (values: { pace: string }) => string;
  function often(
    { total, days }: Year,
    { daily, slowly }: { daily: Pace; slowly: Pace },
  ) {
    const pace = total / days.length;
    return pace > 2 / 3 // "one every 1 days" is one a day
      ? daily({ pace: write(Math.round(pace)) })
      : slowly({ pace: write(1 / pace) });
  }
  function compared({ total, lastYear }: Year) {
    if (!lastYear) return "";
    const times = total / lastYear;
    const last = write(lastYear);
    if (times >= 2.5) return words.number.times({ times: write(times) });
    if (times >= 1.05)
      return words.number.more({ percent: percent(times - 1) });
    return times > 0.95
      ? words.number.same({ last })
      : words.number.less({ last });
  }

  /** A share in the middle of a sentence. */
  const aloud = (share: number) =>
    percent(share).replace("<1%", words.winner.tiny);

  /** What each scene says, if it says anything. */
  function voice(): Voice | null {
    switch (scene) {
      case "door":
        return {
          title: words.door.title,
          text: words.door.text({ days: String(count) }),
        };
      case "counting":
        return {
          title: linked
            ? words.counting.theirs({ handle: breakName(handle) })
            : words.counting.title,
          text: late ? words.counting.slow : undefined,
        };
      case "missing":
        return {
          title: words.missing.title,
          text: words.missing.text({ handle }),
        };
      case "busy":
        return { title: words.busy.title, text: words.busy.text };
      case "graph": {
        const green = String(year?.days.filter(Boolean).length);
        const days = String(year?.days.length);
        const who = year?.login ?? handle;
        return {
          title: linked
            ? words.graph.theirs({ handle: breakName(who) })
            : words.graph.title,
          text: !year?.total
            ? words.graph.none({ days })
            : linked
              ? words.graph.visiting({ green, days, handle: who })
              : words.graph.text({ green, days }),
        };
      }
      case "hold":
        if (counting) return null; // the tally speaks
        return {
          title: words.hold.title,
          text: charging === "early" ? words.hold.early : words.hold.text,
        };
      case "number":
        if (!landed || !year) return null;
        return {
          small: true,
          title: year.total === 1 ? words.number.one : words.number.title,
          text: measured(year),
        };
      case "fact":
        return fact && (landed ? fact.answer : fact.ask);
      case "guess":
        return { title: words.guess.title, text: words.guess.text };
      case "race":
        return { title: words.guess.race({ guess: runners[guess].name }) };
      case "winner": {
        const { name, share } = runners[guess];
        const { right, close, wrong, far, place } = words.winner;
        const near = share / winner.share;
        const at = languages.indexOf(runners[guess]);
        return {
          title: winner.name,
          text:
            runners[guess] === winner
              ? right({
                  second: languages[1].name,
                  share: aloud(languages[1].share),
                })
              : (near < 0.3 ? far : at === 1 ? close : wrong)({
                  guess: name,
                  place:
                    at === 1
                      ? place.second
                      : at === languages.length - 1
                        ? place.last
                        : place.third,
                  share: aloud(share),
                }),
        };
      }
    }
  }
  const said = voice();

  // What the person would post from the two screens that aren't a fact
  const languageCard = (): Fact["card"] => ({
    id: "languages",
    quiet: true,
    title: mine.language.title({ language: breakName(winner.name) }),
    text: mine.language.text({
      second: languages[1].name,
      share: aloud(languages[1].share),
    }),
    figure: {
      kind: "bubble",
      shares: runners.map((runner) => runner.share),
      best: runners.indexOf(winner),
    },
    face: [percent(winner.share), mine.language.face],
    post: mine.language.post({
      language: winner.name,
      share: percent(winner.share),
    }),
  });
  function numberCard(year: Year): Fact["card"] {
    const total = write(year.total);
    // only a year that grew is something to post
    const up = year.lastYear ? year.total / year.lastYear - 1 : 0;
    const grew = up >= 0.05 ? { total, percent: percent(up) } : null;
    const { more, post, postMore, postNone, postOne, none } = mine.number;
    const one = year.total === 1;
    return {
      id: "number",
      figure: { kind: "digits", text: total },
      title: one ? mine.number.one : mine.number.title,
      text: year.total
        ? `${often(year, mine.number)} ${grew ? more(grew) : ""}`.trim()
        : none,
      post: grew
        ? postMore(grew)
        : one
          ? postOne
          : year.total
            ? post({ total })
            : postNone,
    };
  }
  const signed = (card: Fact["card"], on: string): Card => ({
    ground: on,
    ink: inkOn(on),
    handle: year?.login ?? handle,
    ...card,
  });
  /** What the person would post from this screen, once it has said its thing. */
  function postable(): Pick<Fact, "card" | "after"> | null {
    if (!year) return null;
    if (scene === "winner") return { card: languageCard() };
    if (!landed) return null;
    return scene === "number" ? { card: numberCard(year) } : fact;
  }
  const post = postable();
  const last = told === chapters.length - 1;
  // the end of one's own year is for posting, the end of a friend's for doing one
  const posting = last && told >= 0 && !linked;
  const sharing = post && {
    card: {
      ...signed(post.card, ground),
      // the poster is signed, but a post is whoever posts it
      ...(linked && { post: mine.link.title({ handle }) }),
    },
    after: post.after,
    stage,
    locale,
    // the card that sums it all up is a foil one, and so is the gallery it opens
    finish: finish ?? (posting && squares === "here" ? "foil" : "matte"),
    // a material needs WebGL, as the squares do
    onFinish: squares === "here" ? setFinish : undefined,
  };

  /** Every screen for the film, the ones nobody went through too. */
  function screensOf(year: Year): Screen[] {
    const still = () => {};
    return [
      {
        card: signed(
          {
            id: "start",
            post: "",
            ...mine.film.opening,
            figure: {
              kind: "me",
              // the ones of the number, which comes next
              shades: year.levels.map((level) => shadesOn(GRASS)[level]),
            },
          },
          LAWN,
        ),
        play: still,
      },
      {
        card: signed(numberCard(year), GRASS),
        play: (stage) => stage.burst(write(year.total), still),
      },
      ...chapters.map((chapter): Screen => {
        if (chapter !== "languages")
          return {
            card: signed(chapter.card, chapter.ground),
            page: () => chapter.page?.(true),
            play: (stage, lanes) =>
              chapter.play(stage, {
                from: { x: 0, y: 0 },
                lanes,
                count: still,
                turned: still,
                done: still,
              }),
          };
        return {
          card: signed(languageCard(), winner.color),
          page: () =>
            runners.map(({ name }) => (
              <div key={name} data-lane className="flex-1" />
            )),
          play: (stage, lanes) =>
            stage.race(
              lanes,
              runners.map((runner) => runner.share),
              runners.map((runner) => runner.color),
              still,
              () => stage.crown(runners.indexOf(winner), winner.color),
            ),
        };
      }),
    ];
  }
  const roll = useEffectEvent(async () => {
    if (!year || typeof window === "undefined") return; // as for the stage
    const screens = screensOf(year);
    const trip = new AbortController();
    reeling.current = trip;
    // the encoder and everything else of it, only for who gets here
    const { makeReel } = await import("@/share/reel");
    if (trip.signal.aborted) return;
    trip.signal.addEventListener("abort", makeReel(year, screens, setReel));
  });
  const over = posting && landed && squares === "here";
  useEffect(() => {
    if (!over || reeling.current) return;
    const timer = setTimeout(roll, 1500); // the card is still landing
    return () => clearTimeout(timer);
  }, [over]);
  useEffect(() => () => reeling.current?.abort(), []);

  // In the other language the squares write the screen again, from the button,
  // and the pictures are all made again
  const relocate = useEffectEvent(async () => {
    await null; // out of the effect: the squares need the new page's boxes now
    setReel(null);
    reeling.current?.abort();
    reeling.current = null;
    if (telling) visit(told, spot.current);
  });
  useEffect(() => {
    if (spoken.current === locale) return;
    spoken.current = locale;
    relocate();
  }, [locale]);
  function speak(event: MouseEvent) {
    const to = locale === "en" ? "pt" : "en";
    void updateLocale(to); // a cookie, written at once
    document.documentElement.lang = to;
    spot.current = spotOf(event);
    setLocale(to);
  }

  function again() {
    if (linked) setHandle(""); // a friend's: the door waits for their own
    setLinked(false);
    go("");
  }
  const next: Partial<
    Record<Scene, { label: string; run?: (event: MouseEvent) => void }>
  > = {
    missing: {
      label: words.missing.go,
      run: asked ? again : () => setScene("door"),
    },
    busy: { label: words.busy.go, run: () => setAttempt(attempt + 1) },
    graph: { label: words.graph.go }, // a tap anywhere on the scene does it
  };
  const onward = {
    label: !last ? words.go : linked ? words.mine : words.again,
    run: (event: MouseEvent) => visit(told + 1, spotOf(event)),
  };
  if (scene === "winner" || landed)
    next.number = next.fact = next.winner = onward;
  const step = next[scene];
  // the number and whatever answers like it have their words below the squares
  const below = scene === "number" || said?.small;
  // what the squares spell, for those who can't see them
  const figure =
    landed && (scene === "number" ? year && write(year.total) : fact?.figure);
  const racing = scene === "guess" || scene === "race";
  const telling =
    scene === "number" || scene === "fact" || scene === "winner" || racing;
  const row = "justify-center gap-2 sm:gap-6"; // lanes and their buttons line up
  const button =
    "key min-h-14 cursor-pointer select-none whitespace-nowrap rounded-2xl px-5 font-bold sm:px-7 sm:text-lg tight:px-4 tight:text-sm";
  const filled = "bg-(--ink) text-(--ground)";
  // the pile of squares can stand behind it
  const outlined = "border-2 border-(--ink) bg-(--ground) text-(--ink)";

  return (
    <MotionConfig reducedMotion="user">
      <main
        // one finger plays with the squares: no scrolling, no swiping back
        className="relative isolate h-dvh touch-pinch-zoom overflow-hidden tiny:min-h-120 tiny:touch-auto"
        style={
          {
            "--ground": ground,
            "--ink": ink,
            "--fill": LAWN,
            "--wet": INK,
            color: ink,
          } as CSSProperties
        }
        onPointerDownCapture={(event) => {
          event.currentTarget.dataset.tapping = "";
          sound.current?.wake();
          if (onButton(event)) sound.current?.press();
        }}
        onPointerUpCapture={(event) => {
          if (onButton(event)) sound.current?.lift();
        }}
        // a finger opens the sound only here, when it leaves
        onClickCapture={() => sound.current?.wake()}
        onKeyDownCapture={(event) => {
          delete event.currentTarget.dataset.tapping;
          sound.current?.wake();
        }}
      >
        {/* the phone's own bars take the colour of the scene */}
        <meta name="theme-color" content={ground} />
        {grounds.map(({ id, color, x, y }) => (
          <div
            key={id}
            aria-hidden
            className="absolute inset-0 -z-10"
            style={{ "--x": `${x}px`, "--y": `${y}px` } as CSSProperties}
          >
            {id > 0 && (
              <div
                className="flood absolute inset-0"
                style={{
                  background: `color-mix(in oklab, ${color} 45%, ${color === PAPER ? LAWN : PAPER})`,
                }}
              />
            )}
            <div
              className={`absolute inset-0 ${id ? "flood" : ""}`}
              style={{ background: color, "--late": "80ms" } as CSSProperties}
            />
          </div>
        ))}
        <canvas
          ref={canvas}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 size-full"
        />

        <div className="mx-auto flex h-full max-w-5xl flex-col ps-[max(1.25rem,env(safe-area-inset-left))] pe-[max(1.25rem,env(safe-area-inset-right))] pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {/* in front of the words: the names of the screens come down over them */}
          <header className="relative z-30 flex h-11 items-center justify-between gap-4 max-[30rem]:gap-1">
            {telling && (
              <button
                type="button"
                aria-label={words.bar.back}
                onClick={(event) => visit(told - 1, spotOf(event))}
                // its place is kept on a phone, or the squares beside it would move;
                // where the gap is small it pulls in less, so no two buttons share a spot
                className={`-ms-3 -me-4 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-[scale] duration-150 max-[30rem]:-me-1 motion-safe:active:scale-88 ${told < 0 ? "invisible min-[30rem]:hidden" : ""}`}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-6 fill-none stroke-[2.2] stroke-current"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m14.5 6-6 6 6 6" />
                </svg>
              </button>
            )}
            <span
              className={`text-sm ${scene === "door" ? "text-balance" : "min-w-0 flex-1 truncate"} ${telling ? "max-[30rem]:hidden" : ""}`}
            >
              {scene === "door" ? words.door.note : year && `@${year.login}`}
            </span>
            {telling && (
              // beside the way back, where there is no room for the name
              <div className="flex items-center gap-2 max-[30rem]:me-auto">
                <button
                  type="button"
                  aria-label={words.bar.again}
                  onClick={(event) => visit(told, spotOf(event))}
                  // on the narrowest phones its place is the language's: the step it is on plays it again too
                  className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-[rotate,scale] duration-150 motion-safe:active:-rotate-45 motion-safe:active:scale-88 max-[22.5rem]:hidden"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-5 fill-none stroke-[2.6] stroke-current"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5" />
                  </svg>
                </button>
                <Steps
                  names={["number" as const, ...chapters].map(
                    (step) =>
                      words.bar.name[typeof step === "string" ? step : step.id],
                  )}
                  at={told + 1}
                  label={words.bar.steps}
                  say={words.bar.step}
                  onPick={(step) => sound.current?.note(step, 0.1)}
                  onGo={(step, from) => visit(step - 1, from)}
                />
              </div>
            )}
            <div className="flex shrink-0 items-center">
              <Language
                to={locale === "en" ? "pt" : "en"}
                label={words.bar.language}
                onSwitch={speak}
              />
              <MuteToggle
                muted={muted}
                label={muted ? words.bar.unmute : words.bar.mute}
                onToggle={() => {
                  sound.current?.mute(!muted);
                  setMuted(!muted);
                }}
              />
            </div>
          </header>

          {/* biome-ignore lint/a11y/noStaticElementInteractions: the button inside is the accessible way to do the same */}
          {/* biome-ignore lint/a11y/useKeyWithClickEvents: a key on that button arrives here as a click */}
          <div
            className={`flex min-h-0 flex-1 flex-col text-center ${
              scene === "door"
                ? "items-center"
                : "short:grid short:grid-cols-2 short:grid-rows-[1fr_auto] short:gap-x-8"
            }`}
            onClick={scene === "graph" ? knock : running ? hurry : undefined}
          >
            <section
              aria-live="polite"
              // The number's own words come below it. All of them stand in front of
              // the squares and their shadows, but for the rain on the door.
              className={`w-full ${scene === "door" ? "" : "relative z-20"} short:col-start-1 short:row-start-1 short:mt-0 short:self-center ${
                below
                  ? "order-1 mb-6 min-h-40 short:mb-0 short:min-h-0"
                  : "mt-[3vh] min-h-32"
              }`}
            >
              {figure && (
                <p
                  className={
                    squares === "none" ? "font-black leading-none" : "sr-only"
                  }
                  style={{
                    fontSize: `min(20vw, 30vh, calc((min(100vw, 64rem) - 4rem) / ${0.7 * figure.length}))`,
                  }}
                >
                  {figure}
                </p>
              )}
              <AnimatePresence mode="popLayout">
                {said && <Words key={said.title} {...said} />}
                {scene === "hold" && counting && (
                  <motion.div
                    key="tally"
                    aria-hidden
                    className="@container w-full"
                    exit={LEAVE}
                  >
                    <div className={charging === "full" ? "tremble" : ""}>
                      <p
                        ref={tally}
                        // no tabular digits: this face slashes their zero
                        className="font-black leading-none tracking-tight"
                        style={{
                          // the widest digits take about 0.7em each
                          fontSize: `min(11rem, 22dvh, ${100 / (0.7 * Math.max(4, write(year?.total ?? 0).length))}cqi)`,
                        }}
                      />
                      <p ref={day} className="mt-2 font-medium text-xl" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {scene === "door" ? (
              <>
                <form
                  onSubmit={enter}
                  className="land relative z-20 mt-6 flex w-full max-w-lg flex-col gap-4 sm:flex-row"
                  style={{ "--late": "340ms" } as CSSProperties}
                >
                  <label className="flex min-h-14 flex-1 items-center rounded-2xl bg-white px-5 text-lg outline-(--ink) focus-within:outline-3">
                    <span className="sr-only">{words.door.label}</span>
                    <span aria-hidden className="font-bold">
                      @
                    </span>
                    <input
                      name="handle"
                      value={handle}
                      onChange={(event) => {
                        sound.current?.type();
                        stage.current?.hop();
                        setHandle(event.target.value);
                      }}
                      // back for another one: the old handle waits to be typed over
                      // biome-ignore lint/a11y/noAutofocus: they just asked to type
                      autoFocus={handle !== "" || grounds.length > 1}
                      onFocus={(event) => event.target.select()}
                      required
                      autoCapitalize="none"
                      autoComplete="username"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="go"
                      className="w-full bg-transparent font-bold outline-none"
                    />
                  </label>
                  <button type="submit" className={`${button} ${filled}`}>
                    {words.door.go}
                  </button>
                </form>
                {/* on the ground's own colour: the pile of the rain can stand behind */}
                <div
                  className="land relative z-20 mt-4 flex w-full max-w-lg flex-col items-center gap-2"
                  style={{ "--late": "420ms" } as CSSProperties}
                >
                  <button
                    type="button"
                    onClick={signIn}
                    disabled={leaving}
                    aria-busy={leaving}
                    aria-describedby="door-private"
                    className={`group flex w-full items-center justify-center gap-2 disabled:cursor-progress ${button} ${outlined}`}
                  >
                    {/* a lock of squares, whose shackle lifts under the finger,
                        and stays up while GitHub's page comes */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 7 8"
                      shapeRendering="crispEdges"
                      className="size-[1.1em] shrink-0 overflow-visible fill-current"
                    >
                      <path
                        d="M2 0h3v1H2zM1 1h1v3H1zM5 1h1v3H5z"
                        className="transition-transform duration-140 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover:-translate-y-px motion-safe:group-active:-translate-y-px group-aria-busy:-translate-y-px"
                      />
                      <path fillRule="evenodd" d="M0 4h7v4H0zM3 5v2h1V5z" />
                    </svg>
                    {words.door.signIn}
                  </button>
                  <p
                    id="door-private"
                    className="rounded-xl bg-(--ground) px-3 py-1 text-center text-sm text-balance"
                  >
                    {words.door.private}
                  </p>
                </div>
              </>
            ) : (
              // Where the squares stand. One element for every scene: the stage
              // watches it and keeps the shape inside.
              <div
                ref={slot}
                className={`[container-type:size] my-4 flex min-h-0 w-full flex-1 self-center sm:my-8 short:col-start-2 short:row-start-1 short:my-4 short:justify-self-center ${
                  scene === "winner"
                    ? "mb-20 max-w-[min(80%,28rem)] sm:mb-20 short:mb-10 short:h-[calc(100%-3.5rem)]"
                    : "short:h-full"
                } ${below ? "sm:mt-4 sm:mb-14" : ""} ${racing ? row : ""}`}
              >
                {fact?.page && (
                  // a new one every visit, or a replay starts with the old count
                  <Fragment key={grounds.at(-1)?.id}>
                    {fact.page(landed)}
                  </Fragment>
                )}
                {racing &&
                  runners.map((runner) => (
                    <div
                      key={runner.name}
                      data-lane
                      className="min-w-0 max-w-44 flex-1"
                    />
                  ))}
                {scene === "winner" && (
                  <p
                    // written on the squares, which wear the ink, when there are any
                    className={`land relative z-20 m-auto text-balance font-bold text-xl leading-tight ${squares === "none" ? "" : "text-(--ground)"}`}
                    style={{ "--late": "750ms" } as CSSProperties}
                  >
                    <span className="block font-black text-[min(9rem,35cqi,45cqb)] leading-none tracking-tight">
                      <NumberTicker text={percent(winner.share)} late={0.7} />
                    </span>
                    <span className="mx-auto block max-w-52">
                      {words.winner.share}
                    </span>
                  </p>
                )}
              </div>
            )}

            {racing && (
              <div
                className={`flex short:col-start-2 short:row-start-2 ${row}`}
              >
                {runners.map((runner, i) => (
                  <button
                    key={runner.name}
                    type="button"
                    // biome-ignore lint/a11y/noAutofocus: same as the button below, which this scene doesn't have
                    autoFocus={!i}
                    disabled={scene === "race"}
                    data-down={scene === "race"}
                    onClick={() => bet(i)}
                    className={`key relative z-20 flex min-h-16 min-w-0 max-w-44 flex-1 flex-col items-center justify-center rounded-xl px-1 text-center font-bold text-xs leading-tight sm:text-base short:text-xs ${
                      scene === "race" && guess !== i
                        ? "bg-[color-mix(in_srgb,var(--ink)_20%,var(--ground))]"
                        : "cursor-pointer bg-(--ink) text-(--ground)"
                    }`}
                  >
                    <span className="max-w-full break-words">
                      {breakable(runner.name)}
                    </span>
                    {scene === "race" && (
                      <span
                        ref={(element) => {
                          scores.current[i] = element;
                        }}
                        className="font-black text-lg"
                      >
                        0%
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {scene !== "door" && (
              <footer
                // two buttons, one over the other, have their room before they come:
                // the card in front of them never shrinks
                className={`relative z-20 order-2 flex min-h-16 items-start justify-center gap-2 sm:gap-3 short:col-start-1 short:row-start-2 ${posting ? "max-sm:min-h-32 max-sm:flex-col max-sm:items-center max-sm:justify-start short:min-h-32 short:w-fit short:flex-col short:items-center short:justify-start short:justify-self-center" : ""}`}
              >
                {sharing &&
                  (year && posting && squares === "here" ? (
                    <ShareYear
                      {...sharing}
                      reel={reel}
                      screens={screensOf(year).slice(1)}
                      replay={replay}
                      silent={muted}
                    />
                  ) : (
                    <Share key={`share${told}`} {...sharing} main={posting} />
                  ))}
                {step && (
                  <button
                    key={`${scene}${told}`}
                    type="button"
                    // biome-ignore lint/a11y/noAutofocus: the last button is gone, and a keyboard would start over from the top
                    autoFocus={!posting} // there, the one to share takes it
                    // as wide as the one to share over it, wherever they stack
                    className={`${button} land ${posting ? `${outlined} max-sm:w-full max-sm:max-w-96 short:w-full` : filled}`}
                    onClick={step.run}
                  >
                    {step.label}
                  </button>
                )}
                {scene === "hold" && (
                  <HoldButton
                    level={level}
                    label={
                      charging === "full"
                        ? words.hold.full
                        : charging === "yes"
                          ? words.hold.keep
                          : words.hold.go
                    }
                    shaking={charging === "full"}
                    autoFocus
                    data-down={counting}
                    className="key nudge cursor-pointer bg-(--ink) text-(--ground)"
                    onPointerDown={(event) => {
                      event.currentTarget.setPointerCapture(event.pointerId);
                      press();
                    }}
                    onPointerUp={lift}
                    onPointerCancel={lift}
                    onKeyDown={(event) => {
                      if (event.key !== " " && event.key !== "Enter") return;
                      event.preventDefault();
                      if (!event.repeat) press();
                    }}
                    onKeyUp={(event) => {
                      event.preventDefault();
                      lift();
                    }}
                    // a screen reader clicks without pressing: it runs to the end alone
                    onClick={(event) => event.detail === 0 && press()}
                  />
                )}
              </footer>
            )}
          </div>
        </div>
      </main>
    </MotionConfig>
  );
}
