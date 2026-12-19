"use client";

import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import type { PointerEvent, ReactNode } from "react";

// beUI's tilt card (see LICENSE), with its highlight turned into the foil of a
// trading card: two rainbows that slide over each other as it leans.

const LEAN = 22; // degrees, edge to edge
const SPRING = { stiffness: 220, damping: 18, mass: 0.6 };

export function TiltCard({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const across = useMotionValue(0.5);
  const down = useMotionValue(0.5);
  const lit = useMotionValue(0);
  const x = useSpring(across, SPRING);
  const y = useSpring(down, SPRING);
  const shine = useSpring(lit, SPRING);

  function lean(event: PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect();
    across.set((event.clientX - box.left) / box.width);
    down.set((event.clientY - box.top) / box.height);
    lit.set(1);
  }
  function rest() {
    across.set(0.5);
    down.set(0.5);
    lit.set(0);
  }

  const transform = useMotionTemplate`perspective(900px) rotateX(calc((0.5 - ${y}) * ${LEAN}deg)) rotateY(calc((${x} - 0.5) * ${LEAN}deg))`;
  const position = useMotionTemplate`calc(${x} * 100%) calc(${y} * 100%), calc(100% - ${x} * 100%) calc(${y} * 60%), calc(${x} * 100%) calc(${y} * 100%)`;

  if (reduce) return children;
  return (
    // what feels the pointer stays still, or its own lean would move it away
    <div
      className="size-full"
      onPointerMove={lean}
      onPointerLeave={rest}
      onPointerCancel={rest}
    >
      <motion.div style={{ transform }} className="relative size-full">
        {children}
        <motion.div
          aria-hidden
          style={{ backgroundPosition: position, opacity: shine }}
          className="foil pointer-events-none absolute inset-0 rounded-xl"
        />
      </motion.div>
    </div>
  );
}
