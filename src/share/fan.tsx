"use client";

import { useReducedMotion } from "motion/react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from "react";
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

  const pitch = () => {
    const [one, two] = row.current?.querySelectorAll("li") ?? [];
    return two.offsetLeft - one.offsetLeft;
  };
  const go = (to: number) => {
    const last = names.length - 1;
    row.current?.scrollTo({
      left: Math.min(last, Math.max(0, to)) * pitch(),
      behavior: calm ? "auto" : "smooth",
    });
  };
  const open = useEffectEvent(() => {
    if (row.current) row.current.scrollLeft = at * pitch();
  });
  useLayoutEffect(() => open(), []);

  function press(event: KeyboardEvent) {
    const to = {
      ArrowLeft: at - 1,
      ArrowRight: at + 1,
      Home: 0,
      End: names.length - 1,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    go(to);
  }

  /** The mouse takes the row as a finger would, and throws it too. */
  function grab(event: PointerEvent) {
    const box = row.current;
    if (event.pointerType !== "mouse" || event.button || !box) return;
    const [start, from] = [event.clientX, box.scrollLeft];
    let [x, when, speed, held] = [start, event.timeStamp, 0, false];
    const over = new AbortController();
    const { signal } = over;
    const move = (event: globalThis.PointerEvent) => {
      if (!held && Math.abs(event.clientX - start) < 5) return;
      if (!held) {
        held = true;
        box.setPointerCapture(event.pointerId); // and what is under it isn't clicked
        box.style.scrollSnapType = "none";
      }
      const now = (event.clientX - x) / Math.max(1, event.timeStamp - when);
      speed = speed * 0.5 + now * 0.5;
      [x, when] = [event.clientX, event.timeStamp];
      box.scrollLeft = from + start - x;
    };
    const drop = (event: globalThis.PointerEvent) => {
      over.abort();
      if (!held) return;
      const still = event.timeStamp - when > 80; // it stopped before letting go
      // where it would have stopped by itself
      const thrown = box.scrollLeft - (still ? 0 : speed * 260);
      go(Math.round(thrown / pitch()));
      const rest = () => {
        box.style.scrollSnapType = "";
      };
      box.addEventListener("scrollend", rest, { once: true });
      setTimeout(rest, 700); // it was there already, and nothing scrolls
    };
    box.addEventListener("pointermove", move, { signal });
    box.addEventListener("pointerup", drop, { signal });
    box.addEventListener("pointercancel", drop, { signal });
  }

  const arrow = (to: number, label: string, d: string, side: string) => (
    <button
      type="button"
      aria-label={label}
      aria-disabled={!names[to]}
      onClick={() => go(to)}
      className={`absolute top-1/2 z-20 hidden size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-(--ink) text-(--ground) transition-[scale,opacity] duration-150 aria-disabled:cursor-default aria-disabled:opacity-0 pointer-fine:grid motion-safe:active:scale-96 ${side}`}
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
        onScroll={() => {
          const near = (row.current?.scrollLeft ?? 0) / pitch();
          const to = Math.round(near);
          drift.current = near - to;
          if (to !== at && names[to]) onFront(to);
        }}
        className="scrollbar-none -my-8 relative h-[calc(100%+4rem)] cursor-grab snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-xl py-8 active:cursor-grabbing"
      >
        <ul className="fan flex h-full w-max px-[calc(50cqw-var(--high)*9/32)]">
          {children.map((child, i) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: the arrows bring it too
            <li
              key={names[i]}
              onClick={() => i !== at && go(i)}
              className="relative aspect-9/16 h-full shrink-0 snap-center"
            >
              <div inert={i !== at} className="size-full">
                {child}
              </div>
            </li>
          ))}
        </ul>
      </section>
      {arrow(at - 1, words.before, "m14.5 5.5-7 6.5 7 6.5", "start-2")}
      {arrow(at + 1, words.after, "m9.5 5.5 7 6.5-7 6.5", "end-2")}
      <p aria-live="polite" className="sr-only">
        {names[at]}
      </p>
    </>
  );
}
