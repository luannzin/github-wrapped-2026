"use client";

import {
  animate,
  type MotionValue,
  motion,
  useReducedMotion,
  useTransform,
} from "motion/react";
import type { ComponentProps } from "react";
import { EASE_OUT } from "./ease";
import { TextMorph } from "./text-morph";

// beUI's Hold Action Button (see LICENSE). Theirs runs its own clock; here the
// liquid is the story's own progress, so it is full exactly when the year is
// counted. The label is there twice, dry and wet, and the wave cuts between
// the two, so it reads at any level.

/** The liquid runs out as soon as the finger leaves. */
export const drain = (level: MotionValue<number>) =>
  animate(level, 0, { duration: 0.24, ease: EASE_OUT });

export function HoldButton({
  level,
  label,
  shaking,
  className = "",
  ...rest
}: {
  /** How full it is, from 0 to 1. */
  level: MotionValue<number>;
  label: string;
  shaking: boolean;
} & Omit<ComponentProps<typeof motion.button>, "children">) {
  const calm = useReducedMotion();
  const down = useTransform(
    level,
    (full) => `translateY(${100 - 100 * full}%)`,
  );
  const up = useTransform(level, (full) => `translateY(${100 * full - 100}%)`);
  // it swells under the finger
  const scale = useTransform(level, (full) => (calm ? 1 : 1 + full * 0.09));
  const word = `absolute inset-x-0 bottom-0 grid h-20 short:h-16 place-items-center px-7 font-bold text-xl ${shaking ? "tremble" : ""}`;

  return (
    <motion.button
      type="button"
      className={`relative h-20 short:h-16 w-full max-w-96 touch-none select-none rounded-3xl [-webkit-touch-callout:none] ${className}`}
      style={{ scale }}
      onContextMenu={(event) => event.preventDefault()}
      {...rest}
    >
      <span className={word}>
        <TextMorph>{label}</TextMorph>
      </span>
      {/* Safari lets a moving layer bleed past the round corners of
          overflow: hidden. clip-path survives that. */}
      <span
        aria-hidden
        className="@container absolute inset-0 [clip-path:inset(0_round_1.5rem)]"
      >
        <motion.span
          className="liquid absolute inset-x-0 -top-5 bottom-0 bg-(--fill) text-(--wet) will-change-transform"
          style={{ transform: down }}
        >
          {/* goes up as the liquid goes down: it stays where the dry one is */}
          <motion.span className="absolute inset-0" style={{ transform: up }}>
            <span className={word}>
              <TextMorph>{label}</TextMorph>
            </span>
          </motion.span>
        </motion.span>
      </span>
    </motion.button>
  );
}
