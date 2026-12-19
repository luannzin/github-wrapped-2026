"use client";

import {
  animate,
  type MotionValue,
  motion,
  useReducedMotion,
  useTransform,
} from "motion/react";
import type { ComponentProps, ReactNode } from "react";
import { EASE_OUT } from "./ease";
import { TextMorph } from "./text-morph";

// beUI's Hold Action Button (see LICENSE). Theirs runs its own clock; here the
// liquid is the story's own progress, so it is full exactly when the year is
// counted.

/** The liquid runs out as soon as the finger leaves. */
export const drain = (level: MotionValue<number>) =>
  animate(level, 0, { duration: 0.24, ease: EASE_OUT });

/** A label with the liquid rising over it. It is there twice, dry and wet, and
 *  the wave cuts between the two, so it reads at any level. The label is as high
 *  as what it is in, whose corners are round by 1.5rem or `--round`. */
export function Liquid({
  level,
  children,
}: {
  /** How full it is, from 0 to 1. */
  level: MotionValue<number>;
  children: ReactNode;
}) {
  const down = useTransform(
    level,
    (full) => `translateY(${100 - 100 * full}%)`,
  );
  const up = useTransform(level, (full) => `translateY(${100 * full - 100}%)`);
  return (
    <>
      {children}
      {/* Safari lets a moving layer bleed past the round corners of
          overflow: hidden. clip-path survives that. */}
      <span
        aria-hidden
        className="@container absolute inset-0 [clip-path:inset(0_round_var(--round,1.5rem))]"
      >
        <motion.span
          className="liquid absolute inset-x-0 -top-5 bottom-0 bg-(--fill) text-(--wet) will-change-transform"
          style={{ transform: down }}
        >
          {/* goes up as the liquid goes down: it stays where the dry one is */}
          <motion.span className="absolute inset-0" style={{ transform: up }}>
            <span className="absolute inset-x-0 bottom-0">{children}</span>
          </motion.span>
        </motion.span>
      </span>
    </>
  );
}

export function HoldButton({
  level,
  label,
  shaking,
  className = "",
  ...rest
}: {
  level: MotionValue<number>;
  label: string;
  shaking: boolean;
} & Omit<ComponentProps<typeof motion.button>, "children">) {
  const calm = useReducedMotion();
  // it swells under the finger
  const scale = useTransform(level, (full) => (calm ? 1 : 1 + full * 0.09));
  // never quite empty: what there is at the bottom says it can be filled
  const filled = useTransform(level, (full) => 0.13 + full * 0.87);

  return (
    <motion.button
      type="button"
      className={`relative w-full max-w-96 touch-none select-none rounded-3xl [-webkit-touch-callout:none] ${className}`}
      style={{ scale }}
      onContextMenu={(event) => event.preventDefault()}
      {...rest}
    >
      <Liquid level={filled}>
        <span
          className={`grid h-20 short:h-16 place-items-center px-7 font-bold text-xl ${shaking ? "tremble" : ""}`}
        >
          <TextMorph>{label}</TextMorph>
        </span>
      </Liquid>
    </motion.button>
  );
}
