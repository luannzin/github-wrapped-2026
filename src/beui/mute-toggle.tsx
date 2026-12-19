"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { EASE_IN, EASE_OUT, SPRING_PRESS } from "./ease";

// beUI's Mute Toggle (see LICENSE).

const SPEAKER = "M11 5L6 9H3v6h3l5 4V5z";
const INNER = "M15.5 8.5a5 5 0 0 1 0 7";
const OUTER = "M18.5 5.5a9.5 9.5 0 0 1 0 13";
const SLASH = "M3 3l18 18";

// Waves fold back into the speaker quickly; they spring back out.
const FOLD = { duration: 0.16, ease: EASE_IN } as const;
const CUT = { duration: 0.22, ease: EASE_OUT } as const;
const FADE = { duration: 0.16, ease: EASE_OUT } as const;
const STAGGER = 0.07;
// The slash cuts once the waves have gone, and lifts before they return.
const CUT_DELAY = 0.12;
const RIPPLE = { duration: 0.6, ease: EASE_OUT, delay: 0.2 } as const;
const INSTANT = { duration: 0 };

export function MuteToggle({
  muted,
  label,
  onToggle,
}: {
  muted: boolean;
  label: string;
  onToggle: () => void;
}) {
  const reduce = Boolean(useReducedMotion());
  const mask = `mute-gap-${useId().replace(/:/g, "")}`;

  // Each unmute sends one pulse
  const [seen, setSeen] = useState(muted);
  const [pulse, setPulse] = useState(0);
  if (seen !== muted) {
    setSeen(muted);
    if (!muted) setPulse((value) => value + 1);
  }

  const wave = (step: number) => {
    const delay = step * STAGGER;
    const back = CUT_DELAY + delay;
    return {
      initial: false as const,
      style: { originX: 0, originY: 0.5 },
      animate: { scale: muted && !reduce ? 0.3 : 1, opacity: muted ? 0 : 1 },
      transition: muted
        ? {
            scale: reduce ? INSTANT : { ...FOLD, delay },
            opacity: { ...FOLD, delay },
          }
        : {
            scale: reduce ? INSTANT : { ...SPRING_PRESS, delay: back },
            opacity: { ...FADE, delay: back },
          },
    };
  };
  const slash = {
    initial: false as const,
    // a round cap leaves a dot where the line has no length
    animate: { pathLength: muted ? 1 : 0, opacity: muted ? 1 : 0 },
    transition: reduce ? INSTANT : muted ? { ...CUT, delay: CUT_DELAY } : FOLD,
  };

  return (
    <motion.button
      type="button"
      className="-me-2 grid size-11 cursor-pointer place-items-center rounded-full"
      aria-label={label}
      whileTap={{ scale: reduce ? 1 : 0.88 }} // always there: it sets the tabindex
      transition={SPRING_PRESS}
      onClick={onToggle}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="size-6 overflow-visible"
      >
        <defs>
          {/* The slash cuts a gap through the speaker as it draws. */}
          <mask
            id={mask}
            maskUnits="userSpaceOnUse"
            x="-4"
            y="-4"
            width="32"
            height="32"
          >
            <rect
              x="-4"
              y="-4"
              width="32"
              height="32"
              fill="white"
              stroke="none"
            />
            <motion.path
              d={SLASH}
              stroke="black"
              strokeWidth={5.5}
              {...slash}
            />
          </mask>
        </defs>
        <g mask={`url(#${mask})`}>
          <motion.path
            d={SPEAKER}
            fill="currentColor"
            style={{ originX: 1, originY: 0.5 }}
            initial={false}
            animate={
              reduce
                ? { x: 0, scale: 1 }
                : muted
                  ? { x: [0, -1.5, 0], scale: 1 }
                  : { x: 0, scale: [1, 1.14, 1] }
            }
            transition={{
              duration: 0.32,
              ease: EASE_OUT,
              delay: muted ? 0 : CUT_DELAY,
            }}
          />
          <motion.path d={INNER} {...wave(muted ? 1 : 0)} />
          <motion.path d={OUTER} {...wave(muted ? 0 : 1)} />
          {pulse > 0 && !muted && !reduce && (
            <motion.path
              key={pulse}
              d={OUTER}
              style={{ originX: 0, originY: 0.5 }}
              initial={{ x: 0, scale: 1, opacity: 0 }}
              animate={{ x: 4, scale: 1.18, opacity: [0, 0.5, 0] }}
              transition={RIPPLE}
            />
          )}
        </g>
        <motion.path d={SLASH} {...slash} />
      </svg>
    </motion.button>
  );
}
