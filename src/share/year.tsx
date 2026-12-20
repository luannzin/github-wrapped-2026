"use client";

import {
  AnimatePresence,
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
import { choose, MOST, zip } from "./pack";
import type { Card } from "./picture";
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
  Making,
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
  finish: chosen,
  onFinish,
  after,
  reel,
  screens,
  replay,
  silent,
}: Omit<ComponentProps<typeof Share>, "main"> & {
  /** Null until it begins to be made. */
  reel: Reel | null;
  /** The story's sound is off, so the film's music starts off too. */
  silent: boolean;
  /** All the screens that have a poster, the last one being this. */
  screens: Screen[];
  /** Goes to a screen and plays it. */
  replay: (id: string) => void;
}) {
  const { share, story } = translations[locale];
  const words = share.year;
  const { film, pictures, progress, lost, wear, peel }: Reel = reel ?? {
    film: null,
    pictures: [],
    progress: 0,
  };
  // a browser that can't make them out of sight only has them in matte
  const finish = progress === null && !wear ? "matte" : chosen;
  // The card on its own is there before all the others. Once they come from
  // somewhere else, it isn't drawn here again.
  const [first] = useState(finish);
  const shot = usePicture(card, stage, wear ? first : finish, after);
  const panel = usePanel();
  const sheet = useSheet();
  const poster = useId();

  const percent = Math.round((progress ?? 0) * 100);
  const level = useMotionValue(0);
  useEffect(() => {
    const run = animate(level, progress ?? 0, {
      duration: 0.5,
      ease: EASE_OUT,
    });
    return () => run.stop();
  }, [level, progress]);

  // ---- what is in front

  const cards = screens.map(({ card }) => card);
  const sum = cards[cards.length - 1];
  const all = [
    sum.id,
    ...(progress === null ? [] : [FILM]),
    ...cards.slice(0, -1).map(({ id }) => id),
  ];
  const [front, setFront] = useState<string>(sum.id);
  const drift = useRef(0);
  const at = Math.max(0, all.indexOf(front));
  // a film that won't come leaves the front to the card of the year
  if (progress === null && front === FILM) setFront(sum.id);
  const filming = front === FILM;
  const shown = cards.find(({ id }) => id === front) ?? sum;
  /** The poster of a screen, in the last finish there is of it. */
  const pictureOf = (id: string) => {
    const made = pictures.find((one) => one.id === id) ?? null;
    const own = id === sum.id ? shot : null;
    // a poster of its words alone only while there is no other
    return own && (!made || (own.finish === finish && !own.plain)) ? own : made;
  };
  const picture = pictureOf(front);
  const file = filming
    ? film?.file
    : picture?.finish === finish
      ? picture.file
      : undefined;

  const dress = useEffectEvent(() => wear?.(finish, filming ? sum.id : front));
  const dresses = Boolean(wear);
  // biome-ignore lint/correctness/useExhaustiveDependencies: that is when they change it, when it can be changed, and when another one is the first to be made
  useEffect(() => {
    dress();
  }, [finish, front, dresses]);

  // ---- and where it goes

  /** To the phone's own sheet, or to the downloads where there is none. */
  async function give(files: File[], by = sum) {
    if (sheet && navigator.canShare({ files }))
      try {
        return await send(by, files);
      } catch (error) {
        if (declined(error as DOMException)) throw error;
      }
    return save(
      files[1] ? await zip(files, `${card.handle}-2026.zip`) : files[0],
    );
  }
  const does = sheet ? words.share : words.save;
  const icon = <Icon d={sheet ? UP : DOWN} />;
  const { length } = screens;
  const most =
    sheet && panel.open && !dropsFiles() ? Math.min(MOST, length) : length;
  // a phone shares pictures or a video, and a zip takes both
  const extra = !sheet && film ? [film.file] : [];
  const whole =
    pictures.length === length &&
    pictures.every((one) => one.finish === finish);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: nothing to press here, it keeps a tap on the buttons from reaching the scene behind them
    // biome-ignore lint/a11y/useKeyWithClickEvents: same as above
    <div
      className="land w-full max-w-96 sm:w-auto short:w-full"
      onClick={(event) => event.stopPropagation()}
    >
      <motion.button
        type="button"
        // the last button is gone, and a keyboard would start over from the top
        autoFocus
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
          <Print shot={pictureOf(sum.id)} id={poster} />
        </span>
      </motion.button>
      <Frame
        {...panel}
        card={card}
        name={words.button}
        close={share.panel.close}
        holder="@container -mx-5 h-(--high) self-stretch [--high:min(44dvh,26rem)] sm:mx-0 sm:w-[min(44vw,34rem)] sm:[--high:min(80dvh,35rem)]"
        media={
          <Fan
            at={at}
            onFront={(to) => setFront(all[to])}
            drift={drift}
            names={all.map((id) => {
              const card = cards.find((one) => one.id === id);
              return card ? inOne(card) : words.film;
            })}
            words={words}
          >
            {all.map((id, i) => {
              if (id === FILM)
                return film ? (
                  <Player
                    key={film.url}
                    src={film.url}
                    on={filming}
                    silent={silent}
                    words={words}
                    bar={story.bar}
                  />
                ) : (
                  <Pile
                    key={FILM}
                    cards={cards}
                    pictures={pictures}
                    on={filming}
                  />
                );
              const card = cards.find((one) => one.id === id) ?? sum;
              const made = pictureOf(id);
              return (
                <TiltCard key={id}>
                  {(x, y) => (
                    <div
                      style={{ background: card.ground }}
                      className="size-full rounded-xl shadow-black/25 shadow-lg"
                    >
                      {made ? (
                        <Picture
                          url={made.url}
                          alt={share.panel.picture({ title: inOne(card) })}
                          near={Math.abs(i - at) < 3}
                        />
                      ) : (
                        // the ones far away are only their paper
                        Math.abs(i - at) < 3 && (
                          <Making
                            card={card}
                            said={share.panel.making}
                            live={i === at}
                          />
                        )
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
        {peel && onFinish && (
          <Finishes finish={finish} onFinish={onFinish} words={share.finish} />
        )}
        {filming && !film ? (
          <div
            role="progressbar"
            aria-label={words.making}
            aria-valuenow={percent}
            className="relative rounded-xl bg-(--ink) font-bold text-(--ground)"
            style={{ "--round": "0.75rem" } as CSSProperties}
          >
            <Liquid level={level}>
              <span className="flex h-12 items-center gap-3 px-4 tight:gap-2 tight:px-3 tight:text-sm">
                {icon}
                {words.making}
                {/* a number that moves says it is on its way */}
                <span className="ms-auto tabular-nums">{percent}%</span>
              </span>
            </Liquid>
          </div>
        ) : (
          <DoneButton
            className={`${ACT} bg-(--ink) text-(--ground)`}
            label={filming ? does.video : does.picture}
            done={does.done}
            icon={icon}
            run={file ? () => give([file], shown) : null}
          />
        )}
        {/* Android's sheet has nowhere to save it */}
        {sheet && file && (
          <DoneButton
            className={ACT}
            label={filming ? words.save.video : words.save.picture}
            done={words.save.done}
            icon={<Icon d={DOWN} />}
            run={() => save(file)}
          />
        )}
        <div className="grid grid-cols-[2fr_3fr] gap-2 *:justify-center *:px-3 *:text-sm">
          <button
            type="button"
            className={ACT}
            onClick={() => {
              // the panel goes away first, so the scene is seen from its start
              panel.after(() => replay(filming ? cards[0].id : front));
              panel.leave();
            }}
          >
            {words.replay}
          </button>
          <DoneButton
            className={ACT}
            label={
              extra[0]
                ? words.save.whole
                : most < length
                  ? words.share.some({ count: String(most) })
                  : does.all
            }
            done={does.done}
            run={
              whole
                ? () =>
                    give([
                      ...choose(pictures, most).map(({ file }) => file),
                      ...extra,
                    ])
                : null
            }
          />
        </div>
        {sheet ? (
          <Note>
            {filming
              ? words.fits
              : progress === null
                ? lost && words.lost
                : film
                  ? words.ready
                  : words.meanwhile}
          </Note>
        ) : (
          <Links
            card={shown}
            shot={
              filming ? undefined : picture?.finish === finish ? picture : null
            }
            hint={words.fits}
            words={share.panel}
          />
        )}
      </Frame>
    </div>
  );
}

// a light one on a white panel still ends somewhere
const EDGE = "outline-1 outline-black/10 -outline-offset-1";

/** A poster in the row. One in another finish takes its place only when it can be
 *  seen, or they would all go blank for a moment. */
function Picture({
  url,
  alt,
  near,
}: {
  url: string;
  alt: string;
  /** In sight, or about to be. */
  near: boolean;
}) {
  const [seen, setSeen] = useState(url);
  useEffect(() => {
    let gone = false;
    const next = new Image();
    next.src = url;
    (near ? next.decode() : Promise.resolve()).then(
      () => gone || setSeen(url),
      () => {}, // let go of while it was coming
    );
    return () => {
      gone = true;
    };
  }, [url, near]);
  return (
    // biome-ignore lint/performance/noImgElement: made here a moment ago, there is nothing to optimize
    <img
      src={seen}
      alt={alt}
      draggable={false}
      loading="lazy"
      decoding="sync"
      // it comes in over the squares that waited for it
      className={`${EDGE} size-full rounded-xl transition-opacity duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] starting:opacity-0`}
    />
  );
}

const PLAY =
  "M8 5.2v13.6a1 1 0 0 0 1.5.9l11-6.8a1 1 0 0 0 0-1.8l-11-6.8a1 1 0 0 0-1.5.9Z";
const PAUSE = "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z";
const Glyph = ({ d, size }: { d: string; size: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className={`${size} fill-current`}
  >
    <path d={d} />
  </svg>
);

/** The film while it is being made: a square of each screen, lit once its picture
 *  is there, and in front of them the pictures, dealt one over the other. */
function Pile({
  cards,
  pictures,
  on,
}: {
  cards: Card[];
  pictures: Reel["pictures"];
  /** In front of them. */
  on: boolean;
}) {
  const calm = useReducedMotion();
  const [pile, setPile] = useState<{ turn: number; url: string }[]>([]);
  const deal = useEffectEvent(() => {
    const turn = (pile.at(-1)?.turn ?? -1) + 1;
    const { url } = pictures[turn % pictures.length];
    setPile([...pile.slice(-3), { turn, url }]);
  });
  const some = pictures.length > 0;
  useEffect(() => {
    if (!on || !some) return;
    deal();
    if (calm) return;
    const timer = setInterval(deal, 800);
    return () => clearInterval(timer);
  }, [on, some, calm]);

  return (
    <div className="relative grid size-full auto-rows-fr grid-cols-3 gap-1.5 rounded-xl bg-(--ink) p-1.5 shadow-black/25 shadow-lg">
      {Array.from({ length: 15 }, (_, i) => {
        const { id, ground } = cards[i % cards.length];
        const made = pictures.some((one) => one.id === id);
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: they never move
            key={i}
            style={{ background: ground }}
            className={`rounded-md transition-opacity duration-500 ${made ? "" : "opacity-30"}`}
          />
        );
      })}
      <span className="absolute inset-0 m-auto grid size-20 place-items-center rounded-full bg-(--ink) ps-1 text-(--ground)">
        <Glyph d={PLAY} size="size-12" />
      </span>
      {/* not while it is beside them, or one of them would be there twice */}
      <AnimatePresence>
        {on &&
          pile.map(({ turn, url }) => {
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
                exit={{ opacity: 0, transition: { duration: 0.2 } }}
                transition={SPRING_LAYOUT}
                className="absolute inset-0 size-full rounded-xl shadow-black/25 shadow-lg"
              />
            );
          })}
      </AnimatePresence>
    </div>
  );
}

const GONE = { opacity: 0, scale: 0.25, filter: "blur(4px)" };
/** The film, on while it is in front, with its music if the story has sound.
 *  With less motion it waits for a tap. */
function Player({
  src,
  on,
  silent,
  words,
  bar,
}: {
  src: string;
  on: boolean;
  silent: boolean;
  words: { play: string; pause: string };
  bar: { mute: string; unmute: string };
}) {
  const calm = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(silent);
  useEffect(() => {
    const film = video.current;
    if (!film) return;
    if (!on) film.pause();
    else if (!calm)
      film.play().catch(() => {
        // a browser that wants a tap for music: silent, and once more
        if (film.muted) return; // it waits for a tap
        setMuted(true);
        film.muted = true;
        film.play().catch(() => {});
      });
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
        className={`${EDGE} size-full rounded-xl`}
      />
      <button
        type="button"
        aria-label={playing ? words.pause : words.play}
        onClick={() =>
          playing ? video.current?.pause() : video.current?.play()
        }
        className="absolute inset-0 cursor-pointer rounded-xl"
      >
        <span className="absolute start-2 bottom-2 grid size-11 place-items-center rounded-full bg-(--ink) text-(--ground)">
          <AnimatePresence initial={false}>
            <motion.span
              key={String(playing)}
              className="absolute"
              initial={calm ? false : GONE}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={calm ? { opacity: 0 } : GONE}
              transition={{ type: "spring", duration: 0.3, bounce: 0 }}
            >
              <Glyph d={playing ? PAUSE : PLAY} size="size-6" />
            </motion.span>
          </AnimatePresence>
        </span>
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
