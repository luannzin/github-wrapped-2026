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
import { translations } from "@/i18n/generated";
import { PAPER } from "@/story/colors";
import { choose, zip } from "./pack";
import type { Reel } from "./reel";
import {
  ACT,
  DOWN,
  declined,
  dropsFiles,
  Frame,
  Icon,
  Links,
  Note,
  Poster,
  Print,
  type Share,
  save,
  send,
  UP,
  usePanel,
  usePicture,
  useSheet,
} from "./share";

/** The share button of the last screen: the film of the whole year, all of its
 *  pictures, or only this card. The liquid in it is how much of the film there
 *  is, and it opens at any moment, with whatever is ready. */
export function ShareYear({
  card,
  screen,
  stage,
  locale,
  after,
  reel,
  count,
}: Omit<ComponentProps<typeof Share>, "main"> & {
  /** Null until it begins to be made. */
  reel: Reel | null;
  /** How many pictures there will be. */
  count: number;
}) {
  const { share, story } = translations[locale];
  const words = share.year;
  const shot = usePicture(card, stage, after);
  const panel = usePanel();
  const sheet = useSheet();
  const poster = useId();

  const { film, pictures, progress }: Reel = reel ?? {
    film: null,
    pictures: [],
    progress: 0,
  };
  const level = useMotionValue(0);
  useEffect(() => {
    const run = animate(level, progress ?? 0, {
      duration: 0.5,
      ease: EASE_OUT,
    });
    return () => run.stop();
  }, [level, progress]);

  /** To the phone's own sheet, or to the downloads where there is none. */
  async function give(files: File[]) {
    if (sheet && navigator.canShare({ files }))
      try {
        return await send(card, files);
      } catch (error) {
        if (declined(error as DOMException)) throw error;
      }
    save(files[1] ? await zip(files, `${card.handle}-2026.zip`) : files[0]);
  }
  const does = sheet ? words.share : words.save;
  // Android takes ten at a time, and says nothing about the others
  const most = sheet && panel.open && !dropsFiles() ? 10 : count;
  const choice = (label: string, files: File[] | undefined, main: boolean) => (
    <DoneButton
      className={`${ACT} ${main ? "bg-(--ink) text-(--ground)" : ""}`}
      label={label}
      done={does.done}
      icon={<Icon d={sheet ? UP : DOWN} />}
      run={files ? () => give(files) : null}
    />
  );

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: nothing to press here, it keeps a tap on the buttons from reaching the scene behind them
    // biome-ignore lint/a11y/useKeyWithClickEvents: same as above
    <div
      className="land w-full max-w-96 sm:w-auto"
      onClick={(event) => event.stopPropagation()}
    >
      <motion.button
        type="button"
        onClick={panel.unfold}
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
        high="h-[min(44dvh,26rem)]"
        media={
          <div className="relative size-full">
            {shot && (
              <Poster
                shot={shot}
                id={poster}
                alt={share.panel.picture({ title: card.title })}
              />
            )}
            {film ? (
              <Player src={film.url} words={words} bar={story.bar} />
            ) : (
              <Pile pictures={pictures} />
            )}
          </div>
        }
      >
        {progress !== null &&
          (film ? (
            choice(does.video, [film.file], true)
          ) : (
            <div
              role="progressbar"
              aria-label={words.making}
              aria-valuenow={Math.round(progress * 100)}
              className="relative rounded-xl bg-(--ink) font-bold text-(--ground)"
              style={{ "--round": "0.75rem" } as CSSProperties}
            >
              <Liquid level={level}>
                <span className="flex h-12 items-center gap-3 px-4 tight:gap-2 tight:px-3 tight:text-sm">
                  <Icon d={sheet ? UP : DOWN} />
                  {words.making}
                </span>
              </Liquid>
            </div>
          ))}
        {choice(
          does.pictures({ count: String(Math.min(count, most)) }),
          pictures.length === count
            ? choose(pictures, most).map(({ file }) => file)
            : undefined,
          progress === null,
        )}
        {choice(words.card, shot ? [shot.file] : undefined, false)}
        {sheet ? (
          <Note>{film && words.fits}</Note>
        ) : (
          <Links
            card={card}
            screen={screen}
            hint={film ? words.fits : undefined}
            words={share.panel}
          />
        )}
      </Frame>
    </div>
  );
}

/** The pictures, dealt one over the other while the film is being made. */
function Pile({ pictures }: { pictures: Reel["pictures"] }) {
  const calm = useReducedMotion();
  const [pile, setPile] = useState<{ turn: number; url: string }[]>([]);
  const deal = useEffectEvent(() => {
    if (!pictures.length) return;
    const turn = (pile.at(-1)?.turn ?? -1) + 1;
    const { url } = pictures[turn % pictures.length];
    setPile([...pile.slice(-3), { turn, url }]);
  });
  useEffect(() => {
    if (calm) return;
    const timer = setInterval(deal, 800);
    return () => clearInterval(timer);
  }, [calm]);

  return pile.map(({ turn, url }) => {
    const lean = ((turn * 5) % 7) - 3;
    return (
      // biome-ignore lint/performance/noImgElement: made here a moment ago, there is nothing to optimize
      <motion.img
        key={turn}
        src={url}
        alt=""
        initial={{ opacity: 0, scale: 1.3, rotate: lean * 4 }}
        animate={{ opacity: 1, scale: 1, rotate: lean }}
        transition={SPRING_LAYOUT}
        className="absolute inset-0 size-full rounded-xl shadow-black/25 shadow-lg"
      />
    );
  });
}

/** The film, on and silent until asked. With less motion it waits for a tap. */
function Player({
  src,
  words,
  bar,
}: {
  src: string;
  words: { play: string; pause: string };
  bar: { mute: string; unmute: string };
}) {
  const calm = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.2, rotate: 5 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={SPRING_LAYOUT}
      className="absolute inset-0"
    >
      <video
        ref={video}
        muted={muted}
        autoPlay={!calm}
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
