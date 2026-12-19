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
import { type Locale, translations } from "@/i18n/generated";
import type { Commits } from "@/lib/commits";
import { dateOf, daysSoFar, HANDLE, type Year } from "@/lib/year";
import { GRASS, INK, inkOn, LAWN, NIGHT, PAPER } from "./colors";
import { type Fact, factsOf } from "./facts";
import { deal } from "./shapes";
import { createSound, type Sound } from "./sound";
import type { Stage } from "./stage";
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

const percent = (share: number) =>
  share && share < 0.005 ? "<1%" : `${Math.round(share * 100)}%`;

/** Lets TypeScript break as Type/Script on a narrow button. */
const breakable = (name: string) =>
  name.replace(/([a-z])([A-Z])/g, "$1\u200b$2");

/** Where a click happened. One made by a key has no place: its button does. */
function spotOf(event: MouseEvent) {
  if (event.detail) return { x: event.clientX, y: event.clientY };
  const box = (event.target as Element).getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

const onButton = (event: { target: EventTarget }) =>
  (event.target as Element).closest("button:enabled") !== null;

export function Story({ locale }: { locale: Locale }) {
  const words = translations[locale].story;
  const asked = usePathname().slice(1); // the address is the handle
  const [scene, setScene] = useState<Scene>(asked ? "counting" : "door");
  const [handle, setHandle] = useState(asked);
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
  const [guess, setGuess] = useState(0);
  const [muted, setMuted] = useState(false);
  // "none": no WebGL here, so the story is told in words alone
  const [squares, setSquares] = useState<"coming" | "here" | "none">("coming");
  const level = useMotionValue(0); // of the liquid in the hold button

  const canvas = useRef<HTMLCanvasElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const scores = useRef<(HTMLSpanElement | null)[]>([]);
  const tally = useRef<HTMLParagraphElement>(null);
  const day = useRef<HTMLParagraphElement>(null);
  const stage = useRef<Stage | null>(null);
  const sound = useRef<Sound | null>(null);

  const language = locale === "pt" ? "pt-BR" : "en-US";
  const digits = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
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
  const facts = year && factsOf(year, commits, locale, words);
  // "languages" is a chapter of three scenes: the guess, the race, the winner.
  // What the commits tell comes last: they can arrive with the story running.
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
          count: daysSoFar(),
          calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
          sound: noise,
        });
        stage.current = made;
        setSquares("here");
      })
      .catch((error) => {
        console.error(error);
        if (!gone) setSquares("none");
      });
    return () => {
      gone = true;
      stage.current = null;
      made?.destroy();
      noise.destroy();
    };
  }, []);

  const open = useEffectEvent(async (wanted: string, signal: AbortSignal) => {
    await null; // out of the effect: the squares need the new scene's boxes now
    if (signal.aborted) return;
    setYear(null);
    setCommits(null);
    setLate(false);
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
    // Nobody waits for the commits. Without them the story is only shorter.
    fetch(`/api/commits/${wanted}`, { signal })
      .then((response) => (response.ok ? response.json() : null))
      .then(setCommits)
      .catch(() => {});
    const answer = await fetch(`/api/year/${wanted}`, { signal })
      .then(async (response) =>
        response.ok ? ((await response.json()) as Year) : response.status,
      )
      .catch(() => 0);
    clearTimeout(slow);
    if (signal.aborted) return;
    if (typeof answer === "number") {
      stage.current?.collapse(window.innerWidth / 2, window.innerHeight / 2);
      return setScene(answer === 404 ? "missing" : "busy");
    }
    // GitHub's today and the visitor's can be a day apart
    const fit = (values: number[]) =>
      Array.from({ length: daysSoFar() }, (_, i) => values[i] ?? 0);
    const found = {
      ...answer,
      days: fit(answer.days),
      levels: fit(answer.levels),
    };
    setYear(found);
    const show = () => setScene("graph");
    if (stage.current) stage.current.fill(found, show);
    else show();
  });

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

  function knock(event: MouseEvent) {
    const { x, y } = spotOf(event);
    stage.current?.collapse(x, y);
    level.jump(0);
    setCharging("no");
    setScene("hold");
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
        while (counted <= last) sum += year.days[counted++];
        if (!tally.current || !day.current) return;
        tally.current.textContent = digits.format(sum);
        tally.current.style.setProperty(
          "font-stretch",
          `${75 + (50 * last) / year.days.length}%`,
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
    const land = () => setTimeout(() => setLanded(true), 400);
    if (stage.current) stage.current.burst(String(year.total), land);
    else land();
  }

  /** On to the next chapter, from where the visitor tapped. */
  function forward(event: MouseEvent) {
    const from = spotOf(event);
    const next = chapters[told + 1];
    if (!next) return again();
    if (next === "languages") {
      flood(NIGHT, from.x, from.y);
      stage.current?.collapse(from.x, from.y, NIGHT);
      setTold(told + 1);
      return setScene("guess");
    }
    // the squares fill the boxes of the new page: it has to be there first
    flushSync(() => {
      flood(next.ground, from.x, from.y);
      setLanded(false);
      setTold(told + 1);
      setScene("fact");
    });
    const done = () => setLanded(true);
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
      done,
    });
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
      deal(
        runners.map((runner) => runner.share),
        daysSoFar(),
      ),
      runners.map((runner) => runner.color),
      (tower, done) => {
        const score = scores.current[tower];
        if (score) score.textContent = percent(runners[tower].share * done);
      },
      finish,
    );
  }

  const counting = charging === "yes" || charging === "full";

  /** Is the number a lot? The only fair ruler is the same person a year ago. */
  function compared({ total, lastYear, days }: Year) {
    const pace = total / days.length;
    if (!total) return words.number.none;
    if (!lastYear)
      return pace >= 1
        ? words.number.daily({ pace: digits.format(Math.round(pace)) })
        : words.number.slowly({ pace: digits.format(1 / pace) });
    const times = total / lastYear;
    const last = digits.format(lastYear);
    if (times >= 2.5)
      return words.number.times({
        times: digits.format(times < 10 ? times : Math.round(times)),
      });
    if (times >= 1.05)
      return words.number.more({ percent: percent(times - 1) });
    return times > 0.95
      ? words.number.same({ last })
      : words.number.less({ last });
  }

  /** What each scene says, if it says anything. */
  function voice(): Voice | null {
    switch (scene) {
      case "door":
        return {
          title: words.door.title,
          text: words.door.text({ days: String(daysSoFar()) }),
        };
      case "counting":
        return {
          title: words.counting.title,
          text: late ? words.counting.slow : undefined,
        };
      case "missing":
        return {
          title: words.missing.title,
          text: words.missing.text({ handle }),
        };
      case "busy":
        return { title: words.busy.title, text: words.busy.text };
      case "graph":
        return {
          title: words.graph.title,
          text: words.graph.text({
            green: String(year?.days.filter(Boolean).length),
            days: String(year?.days.length),
          }),
        };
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
          title: words.number.title,
          text: compared(year),
        };
      case "fact":
        return fact && (landed ? fact.answer : fact.ask);
      case "guess":
        return { title: words.guess.title, text: words.guess.text };
      case "race":
        return { title: words.guess.race({ guess: runners[guess].name }) };
      case "winner":
        return {
          title: winner.name,
          text:
            runners[guess] === winner
              ? words.winner.right
              : words.winner.wrong({
                  guess: runners[guess].name,
                  share: percent(runners[guess].share),
                }),
        };
    }
  }
  const said = voice();

  const again = () => go("");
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
    label: told < chapters.length - 1 ? words.go : words.winner.go,
    run: forward,
  };
  if (scene === "winner" || landed)
    next.number = next.fact = next.winner = onward;
  const step = next[scene];
  // the number and whatever answers like it have their words below the squares
  const below = scene === "number" || said?.small;
  // what the squares spell, for those who can't see them
  const figure =
    landed &&
    (scene === "number" ? year && digits.format(year.total) : fact?.figure);
  const racing = scene === "guess" || scene === "race";
  const row = "justify-center gap-2 sm:gap-6"; // lanes and their buttons line up
  const button =
    "key min-h-14 cursor-pointer select-none rounded-2xl bg-(--ink) px-7 font-bold text-(--ground) text-lg";

  return (
    <MotionConfig reducedMotion="user">
      <main
        // one finger plays with the squares: no scrolling, no swiping back
        className="relative isolate h-dvh touch-pinch-zoom overflow-hidden"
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
          <header className="relative z-20 flex h-11 items-center justify-between">
            <span className="text-sm">
              {scene === "door" ? words.door.note : year && `@${year.login}`}
            </span>
            <MuteToggle
              muted={muted}
              label={muted ? words.bar.unmute : words.bar.mute}
              onToggle={() => {
                sound.current?.mute(!muted);
                setMuted(!muted);
              }}
            />
          </header>

          {/* biome-ignore lint/a11y/noStaticElementInteractions: the button inside is the accessible way to do the same */}
          {/* biome-ignore lint/a11y/useKeyWithClickEvents: a key on that button arrives here as a click */}
          <div
            className={`flex min-h-0 flex-1 flex-col text-center ${
              scene === "door"
                ? "items-center"
                : "short:grid short:grid-cols-2 short:grid-rows-[1fr_auto] short:gap-x-8"
            }`}
            onClick={scene === "graph" ? knock : undefined}
          >
            <section
              aria-live="polite"
              // the number's own words come below it
              className={`w-full short:col-start-1 short:row-start-1 short:mt-0 short:self-center ${
                below
                  ? "order-1 mb-6 min-h-40 short:mb-0 short:min-h-0"
                  : "mt-[3vh] min-h-32"
              }`}
            >
              {figure && (
                <p
                  className={
                    squares === "none"
                      ? "font-black text-[20vw] leading-none"
                      : "sr-only"
                  }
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
                          fontSize: `min(11rem, 22dvh, ${100 / (0.7 * Math.max(4, digits.format(year?.total ?? 0).length))}cqi)`,
                        }}
                      />
                      <p ref={day} className="mt-2 font-medium text-xl" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {scene === "door" ? (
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
                    required
                    autoCapitalize="none"
                    autoComplete="username"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="go"
                    className="w-full bg-transparent font-bold outline-none"
                  />
                </label>
                <button type="submit" className={button}>
                  {words.door.go}
                </button>
              </form>
            ) : (
              // Where the squares stand. One element for every scene: the stage
              // watches it and keeps the shape inside.
              <div
                ref={slot}
                className={`[container-type:size] my-4 flex min-h-0 w-full flex-1 self-center sm:my-8 short:col-start-2 short:row-start-1 short:my-4 short:h-full short:justify-self-center ${
                  scene === "winner"
                    ? "mb-20 max-w-[min(80%,28rem)] sm:mb-20 short:mb-20"
                    : ""
                } ${below ? "sm:mt-4 sm:mb-14" : ""} ${racing ? row : ""}`}
              >
                {fact?.page && (
                  <Fragment key={fact.id}>{fact.page(landed)}</Fragment>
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
                    className="land relative z-20 m-auto max-w-64 text-balance font-bold text-(--ground) text-xl leading-tight"
                    style={{ "--late": "750ms" } as CSSProperties}
                  >
                    <span className="block font-black text-[min(9rem,35cqi)] leading-none tracking-tight">
                      <NumberTicker text={percent(winner.share)} late={0.7} />
                    </span>
                    {words.winner.share}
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
                    disabled={scene === "race"}
                    data-down={scene === "race"}
                    onClick={() => bet(i)}
                    className={`key relative z-20 flex min-h-16 min-w-0 max-w-44 flex-1 flex-col items-center justify-center rounded-xl px-1 text-center font-bold text-xs leading-tight sm:text-base ${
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
              <footer className="relative z-20 order-2 flex min-h-16 justify-center short:col-start-1 short:row-start-2">
                {step && (
                  <button
                    key={`${scene}${told}`}
                    type="button"
                    // biome-ignore lint/a11y/noAutofocus: the last button is gone, and a keyboard would start over from the top
                    autoFocus
                    className={`${button} land`}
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
                    className="key cursor-pointer bg-(--ink) text-(--ground)"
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
