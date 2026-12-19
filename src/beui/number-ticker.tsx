"use client";

import { motion, useReducedMotion } from "motion/react";
import { EASE_OUT } from "./ease";

// beUI's Number Ticker (see LICENSE): every digit is a column that rolls to its
// place, the last ones a beat later.

const TALL = 1.1; // em
const DIGITS = [..."0123456789"];

/** Rolls up to `text` when it appears. Anything that isn't a digit stands still. */
export function NumberTicker({
  text,
  late = 0,
}: {
  text: string;
  late?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <span className="inline-flex items-baseline">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex items-baseline">
        {Array.from(text, (char, i) => {
          const key = `${text}-${i}`;
          if (!DIGITS.includes(char)) return <span key={key}>{char}</span>;
          return (
            // The invisible digit gives the slot its baseline and its width;
            // clip-path hides the column without moving either
            <span
              key={key}
              className="relative inline-block h-[1.1em] text-center leading-[1.1em] [clip-path:inset(0)]"
            >
              <span className="invisible">{char}</span>
              <motion.span
                className="absolute inset-x-0 top-0 flex flex-col items-center will-change-transform"
                initial={{ transform: "translateY(0em)" }}
                animate={{ transform: `translateY(${-Number(char) * TALL}em)` }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : { duration: 1.1, delay: late + i * 0.09, ease: EASE_OUT }
                }
              >
                {DIGITS.map((digit) => (
                  <span key={digit} className="h-[1.1em]">
                    {digit}
                  </span>
                ))}
              </motion.span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
