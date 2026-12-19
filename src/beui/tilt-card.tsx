"use client";

import {
  type MotionValue,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import type { PointerEvent, ReactNode } from "react";

// beUI's tilt card (see LICENSE). Its highlight is left to what is inside, which
// is told where the pointer is, from 0 to 1.

const LEAN = 22; // degrees, edge to edge
const SPRING = { stiffness: 220, damping: 18, mass: 0.6 };

export function TiltCard({
  children,
}: {
  children: (x: MotionValue<number>, y: MotionValue<number>) => ReactNode;
}) {
  const reduce = useReducedMotion();
  const across = useMotionValue(0.5);
  const down = useMotionValue(0.5);
  const x = useSpring(across, SPRING);
  const y = useSpring(down, SPRING);

  function lean(event: PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect();
    across.set((event.clientX - box.left) / box.width);
    down.set((event.clientY - box.top) / box.height);
  }
  function rest() {
    across.set(0.5);
    down.set(0.5);
  }

  const transform = useMotionTemplate`perspective(900px) rotateX(calc((0.5 - ${y}) * ${LEAN}deg)) rotateY(calc((${x} - 0.5) * ${LEAN}deg))`;

  if (reduce) return children(x, y);
  return (
    // what feels the pointer stays still, or its own lean would move it away
    <div
      className="size-full"
      onPointerMove={lean}
      onPointerLeave={rest}
      onPointerCancel={rest}
    >
      <motion.div style={{ transform }} className="relative size-full">
        {children(x, y)}
      </motion.div>
    </div>
  );
}
