"use client";

import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import {
  type ComponentProps,
  type CSSProperties,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import { DoneButton } from "@/beui/done-button";
import { EASE_OUT, SPRING_LAYOUT } from "@/beui/ease";
import { Liquid } from "@/beui/hold-button";
import { MuteToggle } from "@/beui/mute-toggle";
import { TiltCard } from "@/beui/tilt-card";
import { translations } from "@/i18n/generated";
import { PAPER } from "@/story/colors";
import { Fan } from "./fan";
import { Finishes, Lit } from "./lit";
import { choose, zip } from "./pack";
import type { Reel, Screen } from "./reel";
import {
  ACT,
  DOWN,
  declined,
  dropsFiles,
  Frame,
  Icon,
  inOne,
  Links,
  Note,
  Print,
  type Share,
  save,
  send,
  UP,
  usePanel,
  usePicture,
  useSheet,
} from "./share";

const FILM = "film"; // among the ids of the screens

/** The share button of the last screen: every poster of the year to flick
 *  through, with the film next to the card that sums it up. What is in front is
 *  what goes out. The liquid is how much of the film there is, and the panel
 *  opens at any moment, with whatever is ready. */
export function ShareYear({
  card,
  stage,
  locale,
  finish,
  onFinish,
  after,
  reel,
  screens,
  replay,
}: Omit<ComponentProps<typeof Share>, "main" | "screen"> & {
  /** Null until it begins to be made. */
  reel: Reel | null;
  /** All the screens that have a poster, the last one being this. */
  screens: Screen[];
  /** Goes to a screen and plays it. */
  replay: (id: string) => void;
}) {
  const { share, story } = translations[locale];
  const words = share.year;
  const { film, pictures, progress, wear, peel }: Reel = reel ?? {
    film: null,
    pictures: [],
    progress: 0,
  };
  // the card on its own is there before all the others
  const shot = usePicture(card, stage, finish, after);
  const panel = usePanel();
  const sheet = useSheet();
  const poster = useId();

  const level = useMotionValue(0);
  useEffect(() => {
    const run = animate(level, progress ?? 0, {
      duration: 0.5,
      ease: EASE_OUT,
    });
    return () => run.stop();
  }, [level, progress]);

  // ---- what is in front

  const sum = screens[screens.length - 1];
  const all = [
    sum.id,
    ...(progress === null ? [] : [FILM]),
    ...screens.slice(0, -1).map(({ id }) => id),
  ];
  const [front, setFront] = useState(sum.id);
  const drift = useRef(0);
  const at = Math.max(0, all.indexOf(front));
  const filming = front === FILM;
  const shown = screens.find(({ id }) => id === front) ?? sum;
  /** The poster of a screen, in the last finish there is of it. */
  const pictureOf = (id: string) => {
    const made = pictures.find((one) => one.id === id);
    return id === sum.id && made?.finish !== finish ? (shot ?? made) : made;
  };
  const picture = pictureOf(front);
  const file = filming
    ? film?.file
    : picture?.finish === finish
      ? picture.file
      : undefined;

  const dress = useEffectEvent(() => wear?.(finish, filming ? sum.id : front));
  const dresses = Boolean(wear);
  // biome-ignore lint/correctness/useExhaustiveDependencies: that is when they change it, or when it can be changed
  useEffect(() => {
    dress();
  }, [finish, dresses]);

  // ---- and where it goes

  /** To the phone's own sheet, or to the downloads where there is none. */
  async function give(files: File[], by = sum.card) {
    if (sheet && navigator.canShare({ files }))
      try {
        return await send(by, files);
      } catch (error) {
        if (declined(error as DOMException)) throw error;
      }
    save(files[1] ? await zip(files, `${card.handle}-2026.zip`) : files[0]);
  }
  const does = sheet ? words.share : words.save;
  const icon = <Icon d={sheet ? UP : DOWN} />;
  const { length } = screens;
  // Android takes ten at a time, and says nothing about the others
  const most =
    sheet && panel.open && !dropsFiles() ? Math.min(10, length) : length;
  const whole =
    pictures.length === length &&
    pictures.every((one) => one.finish === finish);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: nothing to press here, it keeps a tap on the buttons from reaching the scene behind them
    // biome-ignore lint/a11y/useKeyWithClickEvents: same as above
    <div
      className="land w-full max-w-96 sm:w-auto"
      onClick={(event) => event.stopPropagation()}
    >
      <motion.button
        type="button"
        onClick={() => {
          setFront(film ? FILM : sum.id);
          panel.unfold();
        }}
        // it jumps once, when the film is there
        animate={film ? { scale: [1, 1.08, 0.98, 1] } : {}}
        transition={{ duration: 0.5 }}
        style={{ "--fill": PAPER, "--round": "1rem" } as CSSProperties}
        className="key group relative w-full cursor-pointer select-none rounded-2xl bg-(--ink) font-bold text-(--ground) text-lg tight:text-base"
      >
        <Liquid level={level}>
          <span className="flex h-14 items-center justify-center ps-15 pe-5 tight:ps-14 tight:pe-3">
            {words.button}
          </span>
        </Liquid>
        <span className="absolute inset-y-0 start-4 grid place-items-center">
          <Print shot={shot} id={poster} />
        </span>
      </motion.button>
      <Frame
        {...panel}
        card={card}
        name={words.button}
        close={share.panel.close}
        holder="@container -mx-5 h-(--high) self-stretch [--high:min(44dvh,26rem)] sm:mx-0 sm:w-[min(44vw,27rem)] sm:[--high:min(80dvh,35rem)]"
        media={
          <Fan
            at={at}
            onFront={(to) => setFront(all[to])}
            drift={drift}
            names={all.map((id) => {
              const { title } = screens.find((one) => one.id === id)?.card ?? {
                title: words.film,
              };
              return inOne(title);
            })}
            words={words}
          >
            {all.map((id) => {
              if (id === FILM)
                return film ? (
                  <Player
                    key={film.url}
                    src={film.url}
                    on={filming}
                    words={words}
                    bar={story.bar}
                  />
                ) : (
                  <Pile key={FILM} pictures={pictures} on={filming} />
                );
              const { card } = screens.find((one) => one.id === id) ?? sum;
              const made = pictureOf(id);
              return (
                <TiltCard key={id}>
                  {(x, y) => (
                    <div
                      style={{ background: card.ground }}
                      className="size-full rounded-xl shadow-black/25 shadow-lg"
                    >
                      {made && (
                        // biome-ignore lint/performance/noImgElement: made here a moment ago, there is nothing to optimize
                        <img
                          src={made.url}
                          alt={share.panel.picture({
                            title: inOne(card.title),
                          })}
                          draggable={false}
                          loading="lazy"
                          decoding="async"
                          className="size-full rounded-xl"
                        />
                      )}
                      {id === front &&
                        finish !== "matte" &&
                        peel &&
                        pictures.some((one) => one.id === id) && (
                          <Lit
                            finish={finish}
                            card={card}
                            peel={() => peel(id)}
                            x={x}
                            y={y}
                            drift={drift}
                          />
                        )}
                    </div>
                  )}
                </TiltCard>
              );
            })}
          </Fan>
        }
      >
        {peel && (
          <Finishes finish={finish} onFinish={onFinish} words={share.finish} />
        )}
        {filming && !film ? (
          <div
            role="progressbar"
            aria-label={words.making}
            aria-valuenow={Math.round((progress ?? 0) * 100)}
            className="relative rounded-xl bg-(--ink) font-bold text-(--ground)"
            style={{ "--round": "0.75rem" } as CSSProperties}
          >
            <Liquid level={level}>
              <span className="flex h-12 items-center gap-3 px-4 tight:gap-2 tight:px-3 tight:text-sm">
                {icon}
                {words.making}
              </span>
            </Liquid>
          </div>
        ) : (
          <DoneButton
            className={`${ACT} bg-(--ink) text-(--ground)`}
            label={filming ? does.video : does.picture}
            done={does.done}
            icon={icon}
            run={file ? () => give([file], shown.card) : null}
          />
        )}
        <div className="grid grid-cols-2 gap-2 *:justify-center">
          <button
            type="button"
            className={ACT}
            onClick={() => {
              // the panel goes away first, so the scene is seen from its start
              panel.dialog.current?.addEventListener(
                "close",
                () => replay(filming ? screens[0].id : front),
                { once: true },
              );
              panel.leave();
            }}
          >
            {words.replay}
          </button>
          <DoneButton
            className={ACT}
            label={(most < length ? words.share.some : does.all)({
              count: String(most),
            })}
            done={does.done}
            run={
              whole
                ? () => give(choose(pictures, most).map(({ file }) => file))
                : null
            }
          />
        </div>
        {sheet ? (
          <Note>
            {filming
              ? film && words.fits
              : progress !== null && (film ? words.ready : words.making)}
          </Note>
        ) : (
          <Links
            card={shown.card}
            screen={shown.id}
            shot={
              filming ? undefined : picture?.finish === finish ? picture : null
            }
            hint={filming && film ? words.fits : undefined}
            words={share.panel}
          />
        )}
      </Frame>
    </div>
  );
}

/** The pictures, dealt one over the other while the film is being made. */
function Pile({
  pictures,
  on,
}: {
  pictures: Reel["pictures"];
  /** In front of them. */
  on: boolean;
}) {
  const calm = useReducedMotion();
  const [pile, setPile] = useState<{ turn: number; url: string }[]>([]);
  const deal = useEffectEvent(() => {
    if (!pictures.length) return;
    const turn = (pile.at(-1)?.turn ?? -1) + 1;
    const { url } = pictures[turn % pictures.length];
    setPile([...pile.slice(-3), { turn, url }]);
  });
  const still = calm || !on;
  useEffect(() => {
    deal();
    if (still) return;
    const timer = setInterval(deal, 800);
    return () => clearInterval(timer);
  }, [still]);

  return (
    <div className="relative size-full rounded-xl bg-(--ink)/15">
      {pile.map(({ turn, url }) => {
        const lean = ((turn * 5) % 7) - 3;
        return (
          // biome-ignore lint/performance/noImgElement: made here a moment ago, there is nothing to optimize
          <motion.img
            key={turn}
            src={url}
            alt=""
            draggable={false}
            initial={{ opacity: 0, scale: 1.3, rotate: lean * 4 }}
            animate={{ opacity: 1, scale: 1, rotate: lean }}
            transition={SPRING_LAYOUT}
            className="absolute inset-0 size-full rounded-xl shadow-black/25 shadow-lg"
          />
        );
      })}
    </div>
  );
}

/** The film, on and silent until asked, while it is in front. With less motion
 *  it waits for a tap. */
function Player({
  src,
  on,
  words,
  bar,
}: {
  src: string;
  on: boolean;
  words: { play: string; pause: string };
  bar: { mute: string; unmute: string };
}) {
  const calm = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  useEffect(() => {
    if (!on) video.current?.pause();
    else if (!calm) video.current?.play().catch(() => {}); // it waits for a tap
  }, [on, calm]);
  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.2, rotate: 5 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={SPRING_LAYOUT}
      className="relative size-full rounded-xl shadow-black/25 shadow-lg"
    >
      <video
        ref={video}
        muted={muted}
        loop
        playsInline
        src={src}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        // it opens in white, and so is the panel
        className="size-full rounded-xl outline-1 outline-(--ink)/15 -outline-offset-1"
      />
      <button
        type="button"
        aria-label={playing ? words.pause : words.play}
        onClick={() =>
          playing ? video.current?.pause() : video.current?.play()
        }
        className="absolute inset-0 cursor-pointer rounded-xl"
      >
        {!playing && (
          <span className="absolute start-2 bottom-2 grid size-11 place-items-center rounded-full bg-(--ink) text-(--ground)">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-6 fill-current"
            >
              <path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l11-6.8a1 1 0 0 0 0-1.8l-11-6.8a1 1 0 0 0-1.5.9Z" />
            </svg>
          </span>
        )}
      </button>
      <span className="absolute end-2 bottom-2 rounded-full bg-(--ink) pe-2 text-(--ground)">
        <MuteToggle
          muted={muted}
          label={muted ? bar.unmute : bar.mute}
          onToggle={() => {
            // who asks for the music wants it from the first note
            if (muted && video.current) video.current.currentTime = 0;
            setMuted(!muted);
          }}
        />
      </span>
    </motion.div>
  );
}
