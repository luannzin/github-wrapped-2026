"use client";

import { usePathname } from "next/navigation";
import {
  type CSSProperties,
  type MouseEvent,
  type SubmitEvent,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { type Locale, translations } from "@/i18n/generated";
import { dateOf, daysSoFar, HANDLE, type Year } from "@/lib/year";
import { deal } from "./shapes";
import { createSound, type Sound } from "./sound";
import type { Stage } from "./stage";
import { Words } from "./words";

type Scene =
  | "door"
  | "counting"
  | "missing"
  | "busy"
  | "graph"
  | "hold"
  | "number"
  | "guess"
  | "race"
  | "winner";

type Ground = { id: number; color: string; x: number; y: number };

// This dark so that ink or paper reads at 4.5:1 on any language's colour
const INK = "#010804";
const PAPER = "#ffffff";
const LAWN = "#39d353"; // the door: GitHub's brightest day
const GRASS = "#0b8136"; // the number: deep enough for white squares and words
const NIGHT = "#12161c";

/** Dark or white, whichever reads better on this ground. */
function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (light + 0.05) / 0.0518 > 1.05 / (light + 0.05) ? INK : PAPER;
}

const percent = (share: number) =>
  share && share < 0.005 ? "<1%" : `${Math.round(share * 100)}%`;

/** Lets TypeScript break as Type/Script on a narrow button. */
const breakable = (name: string) =>
  name.replace(/([a-z])([A-Z])/g, "$1\u200b$2");

export function Story({ locale }: { locale: Locale }) {
  const words = translations[locale].story;
  const asked = usePathname().slice(1); // the address is the handle
  const [scene, setScene] = useState<Scene>(asked ? "counting" : "door");
  const [handle, setHandle] = useState(asked);
  const [attempt, setAttempt] = useState(0);
  const [year, setYear] = useState<Year | null>(null);
  const [grounds, setGrounds] = useState<Ground[]>([
    { id: 0, color: asked ? PAPER : LAWN, x: 0, y: 0 },
  ]);
  const [late, setLate] = useState(false);
  const [charging, setCharging] = useState<"no" | "yes" | "full" | "early">(
    "no",
  );
  const [landed, setLanded] = useState(false);
  const [guess, setGuess] = useState(0);
  const [muted, setMuted] = useState(false);
  // "none": no WebGL here, so the story is told in words alone
  const [squares, setSquares] = useState<"coming" | "here" | "none">("coming");

  const canvas = useRef<HTMLCanvasElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const lanes = useRef<(HTMLDivElement | null)[]>([]);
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

  /** The next ground pours in from a point, the middle of the screen if none. */
  function flood(
    color: string,
    x = window.innerWidth / 2,
    y = window.innerHeight / 2,
  ) {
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
    sound.current?.wake();
    const wanted = handle.trim().replace(/^@/, "");
    if (HANDLE.test(wanted)) go(wanted);
    else setScene("missing");
  }

  function knock(event: MouseEvent) {
    sound.current?.wake();
    stage.current?.collapse(event.clientX, event.clientY);
    setCharging("no");
    setScene("hold");
  }

  function press() {
    if (!slot.current || !year || charging === "yes" || charging === "full")
      return;
    sound.current?.wake();
    if (!stage.current) return burst();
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
      onFull: () => setCharging("full"),
      onBurst: burst,
    });
  }

  function lift() {
    if (charging === "full") burst();
    else if (charging === "yes") {
      stage.current?.drop();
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
      setScene("number");
    });
    // a beat late: the finger that lets go must not press the next button too
    const land = () => setTimeout(() => setLanded(true), 400);
    if (stage.current) stage.current.burst(String(year.total), land);
    else land();
  }

  function ask(event: MouseEvent) {
    flood(NIGHT, event.clientX, event.clientY);
    setScene("guess");
  }

  function bet(choice: number) {
    const first = runners.indexOf(winner);
    // the towers are built to fit the page as it is during the race
    flushSync(() => {
      setGuess(choice);
      setScene("race");
    });
    const finish = () => {
      const lane = lanes.current[first]?.getBoundingClientRect();
      const { color } = winner;
      flushSync(() => {
        flood(color, lane && lane.left + lane.width / 2, lane?.bottom);
        setScene("winner");
      });
      stage.current?.crown(first, inkOn(color), color);
    };
    if (!stage.current) return finish();
    stage.current.race(
      lanes.current.filter((lane) => lane !== null),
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

  const pace = year ? year.total / year.days.length : 0;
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
    winner: { label: words.winner.go, run: again },
  };
  if (landed)
    next.number =
      languages.length > 1
        ? { label: words.number.go, run: ask }
        : { label: words.winner.go, run: again };
  const step = next[scene];
  const racing = scene === "guess" || scene === "race";
  const row = "justify-center gap-2 sm:gap-6"; // lanes and their buttons line up
  const button =
    "key min-h-14 cursor-pointer select-none rounded-2xl bg-(--ink) px-7 font-bold text-(--ground) text-lg";

  return (
    <main
      // one finger plays with the squares: no scrolling, no swiping back
      className="relative isolate h-dvh touch-pinch-zoom overflow-hidden"
      style={{ "--ground": ground, "--ink": ink, color: ink } as CSSProperties}
      onPointerDownCapture={({ currentTarget }) => {
        currentTarget.dataset.tapping = "";
      }}
      onKeyDownCapture={({ currentTarget }) => {
        delete currentTarget.dataset.tapping;
      }}
    >
      {/* the phone's own bars take the colour of the scene */}
      <meta name="theme-color" content={ground} />
      {grounds.map(({ id, color, x, y }) => (
        <div
          key={id}
          aria-hidden
          className={`absolute inset-0 -z-10 ${id ? "flood" : ""}`}
          style={
            {
              background: color,
              "--x": `${x}px`,
              "--y": `${y}px`,
            } as CSSProperties
          }
        />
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
          <button
            type="button"
            className="-me-2 grid size-11 cursor-pointer place-items-center rounded-full"
            aria-label={muted ? words.bar.unmute : words.bar.mute}
            onClick={() => {
              sound.current?.wake();
              sound.current?.mute(!muted);
              setMuted(!muted);
            }}
          >
            <Speaker muted={muted} />
          </button>
        </header>

        {scene === "door" ? (
          <form
            onSubmit={enter}
            className="mt-[3vh] flex flex-col items-center text-center"
          >
            <Words
              title={words.door.title}
              text={words.door.text({ days: String(daysSoFar()) })}
            />
            <div
              className="land relative z-20 mt-6 flex w-full max-w-lg flex-col gap-4 sm:flex-row"
              style={{ "--late": "210ms" } as CSSProperties}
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
                    sound.current?.wake();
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
            </div>
          </form>
        ) : (
          // biome-ignore lint/a11y/noStaticElementInteractions: the button inside is the accessible way to do the same
          // biome-ignore lint/a11y/useKeyWithClickEvents: a key on that button arrives here as a click
          <div
            className="flex min-h-0 flex-1 flex-col text-center short:grid short:grid-cols-2 short:grid-rows-[1fr_auto] short:gap-x-8"
            onClick={scene === "graph" ? knock : undefined}
          >
            <section
              aria-live="polite"
              // the number's own words come below it
              className={`mt-[3vh] min-h-32 short:col-start-1 short:row-start-1 short:mt-0 short:self-center ${
                scene === "number" ? "hidden" : ""
              }`}
            >
              {scene === "counting" && (
                <Words
                  title={words.counting.title}
                  text={late ? words.counting.slow : undefined}
                />
              )}
              {scene === "missing" && (
                <Words
                  title={words.missing.title}
                  text={words.missing.text({ handle })}
                />
              )}
              {scene === "busy" && (
                <Words title={words.busy.title} text={words.busy.text} />
              )}
              {scene === "graph" && (
                <Words
                  title={words.graph.title}
                  text={words.graph.text({
                    green: String(year?.days.filter(Boolean).length),
                    days: String(year?.days.length),
                  })}
                />
              )}
              {scene === "hold" &&
                (charging === "no" || charging === "early" ? (
                  <Words
                    title={words.hold.title}
                    text={
                      charging === "early" ? words.hold.early : words.hold.text
                    }
                  />
                ) : (
                  <div
                    aria-hidden
                    className={`@container ${charging === "full" ? "tremble" : ""}`}
                  >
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
                ))}
              {scene === "guess" && (
                <Words title={words.guess.title} text={words.guess.text} />
              )}
              {scene === "race" && (
                <Words
                  title={words.guess.race({ guess: runners[guess].name })}
                />
              )}
              {scene === "winner" && winner && (
                <Words
                  title={winner.name}
                  text={
                    runners[guess] === winner
                      ? words.winner.right
                      : words.winner.wrong({
                          guess: runners[guess].name,
                          share: percent(runners[guess].share),
                        })
                  }
                />
              )}
            </section>

            {/* Where the squares stand. One element for every scene: the stage
                watches it and keeps the shape inside. */}
            <div
              ref={slot}
              className={`@container my-4 flex min-h-0 w-full flex-1 self-center sm:my-8 short:col-start-2 short:row-start-1 short:my-4 short:h-full short:justify-self-center ${
                scene === "winner"
                  ? "mb-20 max-w-[min(80%,28rem)] sm:mb-20 short:mb-20"
                  : ""
              } ${scene === "number" ? "sm:mt-4 sm:mb-14" : ""} ${racing ? row : ""}`}
            >
              {racing &&
                runners.map((runner, i) => (
                  <div
                    key={runner.name}
                    ref={(element) => {
                      lanes.current[i] = element;
                    }}
                    className="min-w-0 max-w-44 flex-1"
                  />
                ))}
              {scene === "winner" && (
                <p
                  className="land relative z-20 m-auto max-w-64 text-balance font-bold text-(--ground) text-xl leading-tight"
                  style={{ "--late": "750ms" } as CSSProperties}
                >
                  <span className="block font-black text-[min(9rem,35cqi)] leading-none tracking-tight">
                    {percent(winner.share)}
                  </span>
                  {words.winner.share}
                </p>
              )}
            </div>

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

            {scene === "number" && year && (
              <section
                aria-live="polite"
                className="mb-6 min-h-40 short:col-start-1 short:row-start-1 short:mb-0 short:min-h-0 short:self-center"
              >
                {landed && (
                  <>
                    <p
                      className={
                        squares === "none"
                          ? "font-black text-[20vw] leading-none"
                          : "sr-only"
                      }
                    >
                      {digits.format(year.total)}
                    </p>
                    <Words
                      small
                      title={words.number.title}
                      text={
                        pace === 0
                          ? words.number.none
                          : pace >= 1
                            ? words.number.daily({
                                pace: digits.format(Math.round(pace)),
                              })
                            : words.number.slowly({
                                pace: digits.format(1 / pace),
                              })
                      }
                    />
                  </>
                )}
              </section>
            )}

            <footer className="relative z-20 flex min-h-16 justify-center short:col-start-1 short:row-start-2">
              {step && (
                <button
                  key={scene}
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
                <button
                  type="button"
                  // biome-ignore lint/a11y/noAutofocus: same as above
                  autoFocus
                  data-down={charging === "yes" || charging === "full"}
                  className={`${button} touch-none`}
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    press();
                  }}
                  onPointerUp={lift}
                  onPointerCancel={lift}
                  onContextMenu={(event) => event.preventDefault()}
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
                >
                  {charging === "full"
                    ? words.hold.full
                    : charging === "yes"
                      ? words.hold.keep
                      : words.hold.go}
                </button>
              )}
            </footer>
          </div>
        )}
      </div>
    </main>
  );
}

function Speaker({ muted }: { muted: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-6 fill-none stroke-2 stroke-current"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" className="fill-current" />
      <path
        d={
          muted
            ? "m16 9.5 5 5m0-5-5 5"
            : "M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"
        }
      />
    </svg>
  );
}
