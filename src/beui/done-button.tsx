"use client";
// From beui.dev/micro-interactions/copy-button: any action, not only a copy

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { EASE_OUT } from "./ease";
import { TextMorph } from "./text-morph";

// So fast that the swap never shows an empty slot.
const FADE = { duration: 0.12, ease: EASE_OUT } as const;
// The check's stroke draws a beat after it starts to appear.
const DRAW = { duration: 0.28, ease: EASE_OUT, delay: 0.06 } as const;

// In from a little smaller and blurred, out the same way, so the change
// reads as one gesture in both directions.
const ICON_VARIANTS = {
  enter: (reduce: boolean) => ({
    opacity: 0,
    scale: reduce ? 1 : 0.25,
    filter: reduce ? "blur(0px)" : "blur(4px)",
  }),
  center: { opacity: 1, scale: 1, filter: "blur(0px)" },
  exit: (reduce: boolean) => ({
    opacity: 0,
    scale: reduce ? 1 : 0.25,
    filter: reduce ? "blur(0px)" : "blur(4px)",
    transition: FADE,
  }),
};

/**
 * Does something and confirms it: the icon blurs away as a check draws its
 * stroke, and the words morph into `done`. It settles back by itself.
 */
export function DoneButton({
  label,
  done,
  icon,
  run,
  className,
}: {
  label: string;
  done: string;
  /** Where it fits. Without one, the words say it all. */
  icon?: ReactNode;
  /** Nothing is confirmed until it settles, and nothing at all if it rejects.
   *  Null while there is nothing to do it with. */
  run: (() => Promise<unknown>) | null;
  className: string;
}) {
  const reduce = Boolean(useReducedMotion());
  const [finished, setFinished] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <>
      <button
        type="button"
        disabled={!run}
        className={`disabled:cursor-default disabled:opacity-50 ${className}`}
        onClick={() => {
          run?.().then(
            () => {
              setFinished(true);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => setFinished(false), 1800);
            },
            () => {}, // whoever gave us `run` says what went wrong
          );
        }}
      >
        <span
          aria-hidden="true"
          className={`relative inline-flex size-5 shrink-0 ${icon ? "" : "hidden"}`}
        >
          <AnimatePresence initial={false} custom={reduce}>
            <motion.span
              key={finished ? "check" : "icon"}
              custom={reduce}
              variants={ICON_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                type: "spring",
                duration: 0.3,
                bounce: 0,
                opacity: FADE,
              }}
              className="absolute inset-0"
            >
              {finished ? (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-5 fill-none stroke-3 stroke-current"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <motion.path
                    d="M4.5 12.5l5 5L19.5 7"
                    initial={{ pathLength: reduce ? 1 : 0 }}
                    animate={{ pathLength: 1 }}
                    transition={reduce ? { duration: 0 } : DRAW}
                  />
                </svg>
              ) : (
                icon
              )}
            </motion.span>
          </AnimatePresence>
        </span>
        <TextMorph>{finished ? done : label}</TextMorph>
      </button>
      {/* Outside the button, so the announcement never joins its name. */}
      <span aria-live="polite" className="sr-only">
        {finished ? done : ""}
      </span>
    </>
  );
}
