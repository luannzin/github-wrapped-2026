"use client";

import {
  type AnimationPlaybackControls,
  animate,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from "react";
import { SPRING_LAYOUT } from "@/beui/ease";
import { Icon } from "./share";

/** Cards to flick through. It is a row that scrolls, so the finger has its one to
 *  one and its momentum from the browser. Here are the mouse and the keys. */
export function Fan({
  at,
  onFront,
  drift,
  names,
  words,
  children,
}: {
  /** The one in front. */
  at: number;
  onFront: (at: number) => void;
  /** How far the finger has taken it from its place, in cards. */
  drift: RefObject<number>;
  /** What each one is, for who can't see it. */
  names: string[];
  words: { gallery: string; before: string; after: string };
  children: ReactNode[];
}) {
  const row = useRef<HTMLElement>(null);
  const calm = useReducedMotion();
  /** On its way to a card, when nobody is holding it. */
  const way = useRef<{ to: number; run: AnimationPlaybackControls }>(null);
  /** Where it is by then, in pixels. It keeps its speed from one card to another. */
  const spot = useMotionValue(0);
  const last = names.length - 1;

  const pitch = () => {
    const [one, two] = row.current?.querySelectorAll("li") ?? [];
    return two.offsetLeft - one.offsetLeft;
  };
  /** Puts it at some pixels, and it gives a little past its ends. */
  const put = (left: number) => {
    const box = row.current;
    const list = box?.firstElementChild as HTMLElement;
    if (!box) return;
    box.scrollLeft = left;
    const past = left - Math.max(0, Math.min(last * pitch(), left));
    list.style.translate = past
      ? `${(-past * 0.55) / (1 + (0.55 * Math.abs(past)) / box.clientWidth)}px`
      : "";
  };
  const stop = () => {
    way.current?.run.stop();
    way.current = null;
    if (row.current) row.current.style.scrollSnapType = "";
  };
  /** Takes a card to the front, from where the row is and as fast as it goes. */
  const go = (card: number, velocity = 0, from = row.current?.scrollLeft) => {
    const to = Math.max(0, Math.min(last, card));
    const going = way.current;
    stop();
    if (!row.current || from === undefined) return;
    if (calm) return put(to * pitch());
    row.current.style.scrollSnapType = "none"; // or it would pull too
    if (!going) spot.jump(from);
    const run = animate(spot, to * pitch(), {
      ...SPRING_LAYOUT,
      ...(velocity && { velocity, damping: 24 }), // what was thrown gives a little
      onUpdate: put,
      onComplete: stop,
    });
    way.current = { to, run };
  };
  /** Whoever asks twice in a row goes two cards away. */
  const step = (by: number) => go((way.current?.to ?? at) + by);

  const open = useEffectEvent(() => put(at * pitch()));
  useLayoutEffect(() => open(), []);

  function press(event: KeyboardEvent) {
    const move = {
      ArrowLeft: () => step(-1),
      ArrowRight: () => step(1),
      Home: () => go(0),
      End: () => go(last),
    }[event.key];
    if (!move) return;
    event.preventDefault();
    move();
  }

  /** The mouse takes the row as a finger would, and throws it too. */
  function grab(event: PointerEvent) {
    let held = Boolean(way.current); // caught as it goes by
    stop();
    const box = row.current;
    if (event.pointerType !== "mouse" || event.button || !box) return;
    const hold = () => {
      box.style.scrollSnapType = "none";
    };
    if (held) hold();
    const [start, from] = [event.clientX, box.scrollLeft];
    let [x, when, speed] = [start, event.timeStamp, 0];
    const over = new AbortController();
    const { signal } = over;
    const move = (event: globalThis.PointerEvent) => {
      if (!held && Math.abs(event.clientX - start) < 5) return;
      held = true;
      hold();
      box.setPointerCapture(event.pointerId); // and what is under it isn't clicked
      const now = (event.clientX - x) / Math.max(1, event.timeStamp - when);
      speed = speed * 0.5 + now * 0.5;
      [x, when] = [event.clientX, event.timeStamp];
      put(from + start - x);
    };
    const drop = (event: globalThis.PointerEvent) => {
      over.abort();
      if (!held) return;
      if (event.timeStamp - when > 80) speed = 0; // it stopped before letting go
      const left = from + start - x;
      // to where it would have stopped by itself
      go(Math.round((left - speed * 260) / pitch()), -speed * 1000, left);
    };
    box.addEventListener("pointermove", move, { signal });
    box.addEventListener("pointerup", drop, { signal });
    box.addEventListener("pointercancel", drop, { signal });
  }

  const arrow = (by: number, label: string, d: string, side: string) => (
    <button
      type="button"
      tabIndex={-1} // the keyboard has its own arrows
      aria-label={label}
      aria-disabled={!names[at + by]}
      onClick={() => step(by)}
      onKeyDown={press}
      // A finger has the row itself, and who listens to it has these. The ring
      // cuts them out of a poster as dark as they are.
      className={`sr-only z-20 cursor-pointer place-items-center rounded-full bg-(--ink) text-(--ground) ring-2 ring-(--ground) transition-[scale,opacity] duration-150 aria-disabled:cursor-default aria-disabled:opacity-0 pointer-fine:not-sr-only pointer-fine:absolute pointer-fine:top-1/2 pointer-fine:grid pointer-fine:size-11 pointer-fine:-translate-y-1/2 motion-safe:active:scale-96 motion-safe:hover:scale-110 ${side}`}
    >
      <Icon d={d} />
    </button>
  );

  return (
    <>
      <section
        ref={row}
        aria-label={words.gallery}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: what scrolls has to be in reach of the arrows
        tabIndex={0}
        onKeyDown={press}
        onPointerDown={grab}
        onWheel={stop}
        onScroll={() => {
          const near = (row.current?.scrollLeft ?? 0) / pitch();
          const to = Math.round(near);
          drift.current = near - to;
          if (to === at || !names[to]) return;
          if (!calm) navigator.vibrate?.(5); // each one clicks as it goes by
          onFront(to);
        }}
        // where the panel doesn't end with it, the row fades instead of being cut
        className="scrollbar-none group/row -my-8 relative h-[calc(100%+4rem)] cursor-grab snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain py-8 outline-none active:cursor-grabbing sm:mask-x-from-[calc(100%-3rem)] sm:mask-x-to-100%"
      >
        <ul className="fan flex h-full w-max px-[calc(50cqw-var(--high)*9/32)]">
          {children.map((child, i) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: the arrows bring it too
            <li
              key={names[i]}
              onClick={() => i !== at && go(i)}
              // the ring of the row goes to the one the keys are moving
              className={`relative aspect-9/16 h-full shrink-0 snap-center rounded-xl outline-(--ink) outline-offset-4 ${i === at ? "group-focus-visible/row:outline-3" : ""}`}
            >
              <div inert={i !== at} className="size-full">
                {child}
              </div>
            </li>
          ))}
        </ul>
      </section>
      {arrow(-1, words.before, "m14.5 5.5-7 6.5 7 6.5", "start-2")}
      {arrow(1, words.after, "m9.5 5.5 7 6.5-7 6.5", "end-2")}
      <p aria-live="polite" className="sr-only">
        {names[at]}
      </p>
    </>
  );
}
