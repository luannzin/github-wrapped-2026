"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { DoneButton } from "@/beui/done-button";
import { EASE_OUT, SPRING_LAYOUT, SPRING_PRESS } from "@/beui/ease";
import { QrCode } from "@/beui/qr-code";
import { TiltCard } from "@/beui/tilt-card";
import { Sheet } from "@/coss/drawer";
import { type Locale, translations } from "@/i18n/generated";
import type { Stage } from "@/story/stage";
import type { Finish } from "./finish";
import { Finishes, Lit } from "./lit";
import { oops } from "./oops";
import { type Card, picture, spelled } from "./picture";

const never = () => () => {};
/** A phone whose own share sheet takes a picture. Elsewhere, the panel. */
export const useSheet = () =>
  useSyncExternalStore(
    never,
    () =>
      matchMedia("(pointer: coarse)").matches &&
      Boolean(
        navigator.canShare?.({
          files: [new File([], "2026.png", { type: "image/png" })],
        }),
      ),
    () => false,
  );

const NARROW = "(max-width: 39.99rem)"; // under Tailwind's sm
const useNarrow = () =>
  useSyncExternalStore(
    (change) => {
      const query = matchMedia(NARROW);
      query.addEventListener("change", change);
      return () => query.removeEventListener("change", change);
    },
    () => matchMedia(NARROW).matches,
    () => false,
  );

// Safari on iOS drops the files when a text comes with them
// (https://bugs.webkit.org/show_bug.cgi?id=251500). The address is on the picture.
export const dropsFiles = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export type Shot = {
  file: File;
  url: string;
  finish: Finish;
  /** Its words alone: the squares or the finish failed, and nothing lights it. */
  plain?: boolean;
};

/** Into the downloads. An iPhone's go to Files, so there it opens its own sheet
 *  with the file alone, whose "Save Image" puts it with the photos. */
export async function save(file: File) {
  if (dropsFiles() && navigator.canShare?.({ files: [file] }))
    return navigator.share({ files: [file] }).catch((error) => {
      if (declined(error)) throw error;
      download(file); // a sheet refused after a wait
    });
  download(file);
}

function download(file: File) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(file);
  anchor.download = file.name;
  // some phones' browsers only follow a link that is on the page
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 60_000);
}

/** Opens the phone's own sheet. Rejects if they leave it without choosing. */
export const send = (card: Card, files: File[]) =>
  navigator.share({
    files,
    ...(dropsFiles() ? {} : { text: `${card.post}\n${addressOf(card)}` }),
  });
/** Closing the sheet is an answer too, and a second tap finds it open. */
export const declined = (error: DOMException) =>
  /^(Abort|InvalidState)Error$/.test(error.name);

/** The picture of a card, drawn as soon as the squares settle, so it is ready
 *  before the tap: Safari refuses a share that starts after a wait. With another
 *  finish, the one there was stays until the new one is drawn. */
export function usePicture(
  card: Card,
  stage: RefObject<Stage | null>,
  finish: Finish,
  /** Seconds the last squares take to land after the words do. */
  after = 0.9,
): Shot | null {
  const [settled, setSettled] = useState("");
  const [shot, setShot] = useState<(Shot & { of: string }) | null>(null);
  const drawn = JSON.stringify(card); // a new object with the same words is the same picture
  useEffect(() => {
    const timer = setTimeout(() => setSettled(drawn), after * 1000);
    return () => clearTimeout(timer);
  }, [drawn, after]);
  useEffect(() => {
    if (!settled) return;
    let gone = false;
    (async () => {
      const asked: Card = JSON.parse(settled);
      let plain = false;
      const file = await (finish === "matte"
        ? picture(asked, stage.current)
        : import("./press").then(({ pressed }) =>
            pressed(asked, stage.current, finish),
          )
      ).catch((error) => {
        if (gone) throw error; // nobody waits for it
        oops("picture", error);
        // its words still say it, and can still be posted
        plain = true;
        return picture(asked, null);
      });
      if (gone) return;
      const url = URL.createObjectURL(file);
      setShot({ file, url, finish, plain, of: settled });
    })().catch((error) => gone || oops("words", error));
    return () => {
      gone = true;
    };
  }, [settled, stage, finish]);
  useEffect(() => () => URL.revokeObjectURL(shot?.url ?? ""), [shot]);
  return shot?.of === drawn ? shot : null;
}

export function usePanel() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const next = useRef<(() => void) | null>(null);
  return {
    dialog,
    open,
    unfold() {
      // open before what goes inside exists, so nothing in there measures zero
      if (!dialog.current?.open) dialog.current?.showModal();
      setOpen(true);
    },
    leave: () => setOpen(false),
    /** What runs once the panel is all gone, and the scene in sight again. */
    after: (run: () => void) => {
      next.current = run;
    },
    gone() {
      next.current?.();
      next.current = null;
    },
  };
}

/** The share button of a screen, and its panel. On a phone the panel's first
 *  button opens the phone's own sheet, and the next one saves: Android's sheet
 *  has nowhere to save a picture. */
export function Share({
  card,
  stage,
  locale,
  finish,
  onFinish,
  after,
  main = false,
}: {
  card: Card;
  stage: RefObject<Stage | null>;
  locale: Locale;
  /** What all the posters are made of. */
  finish: Finish;
  /** Without it, there is nothing to choose. */
  onFinish?: (finish: Finish) => void;
  after?: number;
  /** The one thing to do on this screen, and not the second. */
  main?: boolean;
}) {
  const words = translations[locale].share;
  const shot = usePicture(card, stage, finish, after);
  const ready = shot?.finish === finish ? shot : null;
  const panel = usePanel();
  // a poster that arrives while they look comes in where it is waited for, not
  // from the button
  const [waited, setWaited] = useState(false);
  if (panel.open && !shot && !waited) setWaited(true);
  if (!panel.open && waited) setWaited(false);
  const sheet = useSheet();
  const poster = useId();

  function share() {
    stage.current?.hop();
    panel.unfold();
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: nothing to press here, it keeps a tap on the buttons from reaching the scene behind them
    // biome-ignore lint/a11y/useKeyWithClickEvents: same as above
    <div
      // on the last screen, as wide as the button under it, like the gallery's
      className={`land ${main ? "w-full max-w-96 sm:w-auto short:w-full" : ""}`}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        // biome-ignore lint/a11y/noAutofocus: the last button is gone, and a keyboard would start over from the top
        autoFocus={main}
        onClick={share}
        className={`key group flex min-h-14 cursor-pointer select-none items-center gap-3 rounded-2xl ps-4 pe-5 font-bold sm:ps-5 sm:pe-6 sm:text-lg tight:gap-2 tight:ps-3 tight:pe-4 tight:text-sm ${
          main
            ? "w-full justify-center bg-(--ink) text-(--ground)"
            : "border-2 border-(--ink) bg-(--ground) text-(--ink)"
        }`}
      >
        <Print shot={shot} id={poster} />
        {words.button}
      </button>
      <Frame
        {...panel}
        card={card}
        name={words.panel.name}
        close={words.panel.close}
        media={
          <>
            <AnimatePresence initial={false}>
              {!shot && (
                // under the poster, until it has come in over it
                <motion.div
                  key="making"
                  exit={{ opacity: 0, transition: { delay: 0.5, duration: 0 } }}
                  className="absolute inset-0 -z-10"
                >
                  <Making card={card} said={words.panel.making} live />
                </motion.div>
              )}
            </AnimatePresence>
            {shot && (
              <TiltCard>
                {(x, y) => (
                  <>
                    <Poster
                      shot={shot}
                      id={waited ? undefined : poster}
                      alt={words.panel.picture({ title: inOne(card) })}
                    />
                    {finish !== "matte" && !shot.plain && (
                      <Lit
                        finish={finish}
                        card={card}
                        peel={async () =>
                          (await import("./press")).peel(card, stage.current)
                        }
                        x={x}
                        y={y}
                      />
                    )}
                  </>
                )}
              </TiltCard>
            )}
          </>
        }
      >
        {onFinish && (
          <Finishes finish={finish} onFinish={onFinish} words={words.finish} />
        )}
        {sheet && (
          <DoneButton
            className={`${ACT} bg-(--ink) text-(--ground)`}
            label={words.panel.share}
            done={words.panel.shared}
            icon={<Icon d={UP} />}
            run={ready && (() => send(card, [ready.file]))}
          />
        )}
        <DoneButton
          className={sheet ? ACT : `${ACT} bg-(--ink) text-(--ground)`}
          label={words.panel.save}
          done={words.panel.saved}
          icon={<Icon d={DOWN} />}
          run={ready && (() => save(ready.file))}
        />
        <Links card={card} shot={ready} words={words.panel} />
      </Frame>
    </div>
  );
}

/** What a poster says, in one line. */
export const inOne = (card: Card) => spelled(card).replaceAll("\n", " ");

const addressOf = ({ handle }: Card) => `${window.location.origin}/${handle}`;

/** A button of the panel: an outline, because a tint behind the words would
 *  take some languages' colours under 4.5:1. */
const CHOICE =
  // what comes back in a blink isn't seen going away
  "min-h-12 rounded-xl ring-2 ring-(--ink)/25 ring-inset transition-[scale,opacity,--tw-ring-color] duration-150 disabled:delay-400 hover:ring-(--ink) contrast-more:ring-(--ink) motion-safe:active:scale-96";
export const ACT = `${CHOICE} flex cursor-pointer select-none items-center gap-3 px-4 font-bold tight:gap-2 tight:px-3 tight:text-sm`;

/** The poster in the panel, flying in from the button, or, without an `id`,
 *  coming in over its squares. */
function Poster({ shot, id, alt }: { shot: Shot; id?: string; alt: string }) {
  const reduce = useReducedMotion();
  return (
    // biome-ignore lint/performance/noImgElement: drawn here a moment ago, there is nothing to optimize
    <motion.img
      layoutId={reduce ? undefined : id}
      layoutCrossfade={false}
      src={shot.url}
      alt={alt}
      className="size-full rounded-xl"
      initial={id ? false : { opacity: 0, scale: reduce ? 1 : 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={SPRING_LAYOUT}
    />
  );
}

const ROW = 6;
const SQUARES = Array.from({ length: ROW * 8 }, (_, i) => i); // and room under them for the words
/** A poster on its way: its paper, and the squares it is made of lighting up in
 *  a wave. Only the one they look at says so out loud. */
export function Making({
  card,
  said,
  live = false,
}: {
  card: Card;
  said: string;
  live?: boolean;
}) {
  return (
    <div
      style={{ background: card.ground, color: card.ink }}
      className="flex size-full flex-col items-center justify-center gap-3 rounded-xl p-[9%]"
    >
      <div aria-hidden className="grid w-full shrink-0 grid-cols-6 gap-1.5">
        {SQUARES.map((i) => (
          <span
            key={i}
            // the wave goes down and across at once
            style={
              {
                "--late": `${((i % ROW) + Math.floor(i / ROW)) * 70}ms`,
              } as CSSProperties
            }
            className="making aspect-square rounded-[22%] bg-current"
          />
        ))}
      </div>
      <p
        role={live ? "status" : undefined}
        className="text-balance text-center font-bold text-sm leading-tight"
      >
        {said}
      </p>
    </div>
  );
}

/** The poster itself, coming out of the top of the button when it is ready. */
export function Print({ shot, id }: { shot: Shot | null; id: string }) {
  const reduce = Boolean(useReducedMotion());
  return (
    <span
      aria-hidden
      className="relative -my-3 grid h-14 w-8 place-items-center"
    >
      <AnimatePresence initial={false}>
        {shot ? (
          <motion.span
            key={shot.url}
            className="absolute inset-0"
            initial={{
              opacity: 0,
              y: reduce ? 0 : 30,
              rotate: reduce ? -6 : 16,
            }}
            animate={{ opacity: 1, y: -5, rotate: -6 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={SPRING_LAYOUT}
          >
            {/* the ring cuts it out of the ground it has in common with the scene */}
            {/* biome-ignore lint/performance/noImgElement: drawn here a moment ago, there is nothing to optimize */}
            <motion.img
              layoutId={id}
              layoutCrossfade={false}
              src={shot.url}
              alt=""
              draggable={false}
              transition={SPRING_LAYOUT}
              className="size-full rounded-[5px] ring-2 ring-(--ink) transition-[translate] duration-200 motion-safe:group-hover:-translate-y-1"
            />
          </motion.span>
        ) : (
          <motion.span
            key="icon"
            exit={{ opacity: 0, scale: 0.5 }}
            transition={SPRING_PRESS}
          >
            <Icon d={UP} />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/** The panel: what is going to be posted, and next to it what to do with it. */
export function Frame({
  dialog,
  open,
  leave,
  gone,
  card,
  name,
  close,
  holder = "aspect-9/16 h-[min(36dvh,20rem)] sm:h-[min(80dvh,35rem)]",
  media,
  children,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  open: boolean;
  leave: () => void;
  gone: () => void;
  card: Card;
  name: string;
  close: string;
  /** The room of the picture, over the choices or beside them. */
  holder?: string;
  media: ReactNode;
  children: ReactNode;
}) {
  const reduce = Boolean(useReducedMotion());
  const narrow = useNarrow();
  // a phone turned sideways with the sheet up gets the panel, open as well
  useEffect(() => {
    if (open && !narrow && !dialog.current?.open) dialog.current?.showModal();
  }, [open, narrow, dialog]);
  // the scene's colours the other way round, focus rings included
  const turned = {
    "--ground": card.ink,
    "--ink": card.ground,
  } as CSSProperties;
  const shut = (
    <button
      type="button"
      onClick={leave}
      aria-label={close}
      className="absolute end-2 top-2 z-20 grid size-12 cursor-pointer place-items-center rounded-xl transition-[scale] duration-150 motion-safe:active:scale-96 motion-safe:hover:scale-110"
    >
      <Icon d="m6.5 6.5 11 11m0-11-11 11" />
    </button>
  );
  // a phone holds it from the bottom, where the thumb is
  if (narrow)
    return (
      <Sheet
        open={open}
        onClose={leave}
        onGone={gone}
        label={name}
        style={turned}
      >
        <div className="relative flex flex-col items-center gap-4 px-5 pt-3 pb-5">
          {/* its drags sideways are its own, up and down move the sheet */}
          <div
            data-base-ui-swipe-ignore="x"
            className={`relative z-10 ${holder}`}
          >
            {media}
          </div>
          <div className="flex w-full flex-col gap-2 text-start">
            {children}
          </div>
          {shut}
        </div>
      </Sheet>
    );
  return (
    <dialog
      ref={dialog}
      aria-label={name}
      // Escape plays the way out too, and then closes
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
      // a second Escape closes it at once, whatever we say
      onClose={() => {
        leave();
        gone();
      }}
      className="m-0 size-full max-h-none max-w-none overflow-y-auto overscroll-contain bg-transparent outline-none backdrop:bg-transparent"
    >
      <AnimatePresence>
        {open && (
          <div
            key="panel"
            className="grid min-h-full grid-cols-1 place-items-center p-4"
          >
            <motion.div
              role="presentation" // Escape and the close button do the same
              onClick={leave}
              className="fixed inset-0 bg-(--ground)/80"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
            />
            <motion.div
              style={turned}
              className="relative flex w-full max-w-sm flex-col items-center gap-5 rounded-4xl bg-(--ground) p-5 text-(--ink) sm:w-auto sm:max-w-none sm:flex-row sm:items-stretch"
              initial={{
                opacity: 0,
                y: reduce ? 0 : 24,
                scale: reduce ? 1 : 0.96,
              }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: reduce ? 0 : 12,
                scale: reduce ? 1 : 0.98,
                transition: { duration: 0.16, ease: EASE_OUT },
              }}
              // The page is back in reach as soon as this is gone, while the
              // poster is still on its way to the button
              onAnimationComplete={(to: { opacity?: number }) => {
                if (to.opacity === 0) dialog.current?.close();
              }}
              transition={SPRING_LAYOUT}
            >
              {/* above the buttons, because it flies in over them */}
              <div className={`relative z-10 ${holder}`}>{media}</div>
              <div className="flex w-full flex-col gap-2 text-start sm:w-80 sm:pt-12">
                {children}
              </div>
              {shut}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </dialog>
  );
}

/** The other ways out: to copy, to post the link, or to go on from the phone. */
export function Links({
  card,
  shot,
  hint,
  words,
}: {
  card: Card;
  /** To copy. A video can't be, and has something to say in its place. */
  shot?: Shot | null;
  hint?: string;
  words: (typeof translations)[Locale]["share"]["panel"];
}) {
  const [note, setNote] = useState<"paste" | "failed" | null>(null);
  const copy = (make: () => Promise<void>) =>
    make().catch((error) => {
      setNote("failed");
      throw error;
    });
  const link = addressOf(card);
  const text = encodeURIComponent(card.post);
  const url = encodeURIComponent(link);
  const both = encodeURIComponent(`${card.post}\n${link}`);
  return (
    <>
      {shot === undefined ? (
        // as tall as the button, or the panel jumps as a video goes by
        <p className="flex min-h-12 items-center text-pretty text-sm leading-snug">
          {hint}
        </p>
      ) : (
        typeof ClipboardItem === "function" && (
          <DoneButton
            className={ACT}
            label={words.copy}
            done={words.copied}
            icon={
              <Icon d="M9 9V5.5A1.5 1.5 0 0 1 10.5 4h8A1.5 1.5 0 0 1 20 5.5v8a1.5 1.5 0 0 1-1.5 1.5H15M5.5 9h8a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 4 18.5v-8A1.5 1.5 0 0 1 5.5 9Z" />
            }
            run={
              shot &&
              (() =>
                copy(() =>
                  navigator.clipboard.write([
                    new ClipboardItem({ "image/png": shot.file }),
                  ]),
                ))
            }
          />
        )
      )}
      <DoneButton
        className={ACT}
        label={words.link}
        done={words.linked}
        icon={
          <Icon d="M10 14a4 4 0 0 0 5.7 0l3.5-3.5a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0l-3.5 3.5a4 4 0 0 0 5.7 5.7L12 17.7" />
        }
        run={() => copy(() => navigator.clipboard.writeText(link))}
      />
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Post
          href={`https://wa.me/?text=${both}`}
          label={words.send}
          logo={WHATSAPP}
        />
        <Post
          href={`https://x.com/intent/post?text=${text}&url=${url}`}
          label={words.on({ app: "X" })}
          logo={X}
        />
        <Post
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${url}`}
          label={words.on({ app: "LinkedIn" })}
          logo={LINKEDIN}
          onClick={() => {
            navigator.clipboard.writeText(card.post).then(
              () => setNote("paste"),
              () => {}, // the link still goes
            );
          }}
        />
      </div>
      <Note>{note && words[note]}</Note>
      <div className="mt-auto hidden items-center gap-4 sm:pointer-fine:flex">
        <QrCode
          // the phone opens on this very screen
          value={`${link}#${card.id}`}
          size={144}
          delay={250}
          className="shrink-0 rounded-xl"
        />
        <p className="text-pretty font-medium text-sm leading-snug">
          {words.phone}
        </p>
      </div>
    </>
  );
}

/** Two lines kept free, so nothing jumps when it speaks. */
export const Note = ({ children }: { children: ReactNode }) => (
  <p aria-live="polite" className="min-h-10 text-pretty text-sm leading-snug">
    {children}
  </p>
);

function Post({
  href,
  label,
  logo,
  onClick,
}: {
  href: string;
  label: string;
  logo: string;
  onClick?: () => void;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={onClick}
      className={`${CHOICE} grid place-items-center`}
    >
      <span className="sr-only">{label}</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5 fill-current"
      >
        <path d={logo} />
      </svg>
    </a>
  );
}

export const UP =
  "M12 15V3.5m0 0L7.5 8M12 3.5 16.5 8M4.5 14v5a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-5";
export const DOWN = "M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M4.5 19.5h15";
export function Icon({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5 fill-none stroke-[2.25] stroke-current"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

// From Simple Icons (CC0)
const X =
  "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z";
const LINKEDIN =
  "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452z";
const WHATSAPP =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z";
