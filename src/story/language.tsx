import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { MouseEvent } from "react";
import { SPRING_PRESS } from "@/beui/ease";
import type { Locale } from "@/i18n/generated";

/** To the other language: its two letters, which trade places with the next
 *  ones when it is tapped. Its name is said in that language, for who reads it. */
export function Language({
  to,
  label,
  onSwitch,
}: {
  to: Locale;
  label: string;
  onSwitch: (event: MouseEvent) => void;
}) {
  const reduce = Boolean(useReducedMotion());
  const away = {
    opacity: 0,
    scale: reduce ? 1 : 0.25,
    filter: reduce ? "none" : "blur(4px)",
  };
  return (
    <motion.button
      type="button"
      lang={to}
      aria-label={label}
      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full font-bold text-sm uppercase"
      whileTap={{ scale: reduce ? 1 : 0.88 }}
      transition={SPRING_PRESS}
      onClick={onSwitch}
    >
      <AnimatePresence initial={false}>
        <motion.span
          key={to}
          initial={away}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          exit={away}
          transition={{ type: "spring", duration: 0.3, bounce: 0 }}
          className="col-start-1 row-start-1"
        >
          {to}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
