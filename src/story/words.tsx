"use client";

import { motion } from "motion/react";
import type { CSSProperties, Ref } from "react";
import { EASE_OUT } from "@/beui/ease";

/** Words leave faster than they come, and upwards, out of the squares' way. */
export const LEAVE = {
  opacity: 0,
  y: -14,
  transition: { duration: 0.16, ease: EASE_OUT },
} as const;

export type Voice = { title: string; text?: string; small?: boolean };

/**
 * A scene's words: the big line, then the one that explains it. Big lines are
 * broken by hand, with \n, and land letter by letter. globals.css sizes them so
 * the longest always fits.
 */
export function Words({
  title,
  text,
  small,
  ref,
}: Voice & { ref?: Ref<HTMLDivElement> }) {
  const lines = title.split("\n");
  // an m or a w takes the room of a letter and a half
  const longest = Math.max(
    ...lines.map(
      (line) => line.length + line.split(/[mw]/i).length * 0.6 - 0.6,
    ),
  );
  let said = 0;
  return (
    <motion.div ref={ref} className="@container w-full" exit={LEAVE}>
      <h1
        className={small ? "loud loud-small" : "loud"}
        style={{ "--longest": longest } as CSSProperties}
      >
        <span className="sr-only">{title}</span>
        {lines.map((line) => (
          <span key={line} aria-hidden className="block whitespace-pre">
            {Array.from(line, (letter) => {
              const at = said++;
              return (
                <span
                  key={at}
                  className="letter"
                  style={
                    {
                      "--late": `${at * 18}ms`,
                      "--tilt": `${((at * 47) % 50) - 25}deg`,
                    } as CSSProperties
                  }
                >
                  {letter}
                </span>
              );
            })}
          </span>
        ))}
      </h1>
      {text && (
        <p
          key={text}
          className="land mx-auto mt-3 max-w-md text-balance break-words font-medium text-xl leading-[1.4] short:mt-2 short:max-w-none short:text-base short:leading-[1.4]"
          style={{ "--late": "260ms" } as CSSProperties}
        >
          {text}
        </p>
      )}
    </motion.div>
  );
}
