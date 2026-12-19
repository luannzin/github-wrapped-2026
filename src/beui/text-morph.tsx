"use client";

import {
  AnimatePresence,
  animate,
  motion,
  useReducedMotion,
} from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { EASE_OUT, SPRING_LAYOUT, SPRING_SWAP } from "./ease";

// beUI's Text Morph (see LICENSE).

type Glyph = { id: number; char: string };

type Morph = {
  text: string;
  glyphs: Glyph[];
  nextId: number;
  /** For each new glyph, the kept neighbour it travels in with. */
  enterAnchor: Map<number, number>;
  /** For each leaving glyph, the kept neighbour it rides out with. */
  leaveAnchor: Map<number, number>;
  /** Arrival order of new glyphs, left to right. */
  enterOrder: Map<number, number>;
  /** Departure order of leaving glyphs, last letter first. */
  leaveOrder: Map<number, number>;
};

// A little looser than SPRING_SWAP: a small settle on each letter is what makes
// the sequence read as letters landing rather than a fade.
const SPRING_LETTER = {
  type: "spring",
  stiffness: 520,
  damping: 22,
  mass: 0.6,
} as const;
const STAGGER_IN = 0.022;
const STAGGER_OUT = 0.012;
const RISE = 8;
const FADE_IN = { duration: 0.16, ease: EASE_OUT } as const;
const FADE_OUT = { duration: 0.12, ease: EASE_OUT } as const;

/** Index pairs (old, new) of the longest common subsequence of two lists. */
function lcsPairs(a: string[], b: string[]): [number, number][] {
  const cols = b.length + 1;
  const table = new Uint16Array((a.length + 1) * cols);
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i * cols + j] =
        a[i] === b[j]
          ? table[(i + 1) * cols + j + 1] + 1
          : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
  const pairs: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) i++;
    else j++;
  }
  return pairs;
}

/** The nearest kept id, searching one way first and then the other. */
function nearestKept(
  index: number,
  ids: number[],
  kept: Set<number>,
  forwardFirst: boolean,
) {
  const scan = (step: number) => {
    for (let k = index + step; k >= 0 && k < ids.length; k += step)
      if (kept.has(ids[k])) return ids[k];
  };
  return forwardFirst ? (scan(1) ?? scan(-1)) : (scan(-1) ?? scan(1));
}

function firstMorph(text: string): Morph {
  const glyphs = Array.from(text, (char, id) => ({ id, char }));
  return {
    text,
    glyphs,
    nextId: glyphs.length,
    enterAnchor: new Map(),
    leaveAnchor: new Map(),
    enterOrder: new Map(),
    leaveOrder: new Map(),
  };
}

/** Glyphs the two strings share keep their id and their element; the rest leave
 *  or arrive, each tied to the nearest one that stays. */
function nextMorph(previous: Morph, text: string): Morph {
  const chars = Array.from(text);
  const pairs = lcsPairs(
    previous.glyphs.map((glyph) => glyph.char),
    chars,
  );
  const reuse = new Map(pairs.map(([o, n]) => [n, previous.glyphs[o].id]));
  let nextId = previous.nextId;
  const glyphs = chars.map((char, index) => ({
    id: reuse.get(index) ?? nextId++,
    char,
  }));

  const kept = new Set(reuse.values());
  const oldIds = previous.glyphs.map((glyph) => glyph.id);
  const newIds = glyphs.map((glyph) => glyph.id);
  const anchors = (ids: number[], forwardFirst: boolean) => {
    const found = new Map<number, number>();
    ids.forEach((id, index) => {
      if (kept.has(id)) return;
      const anchor = nearestKept(index, ids, kept, forwardFirst);
      if (anchor !== undefined) found.set(id, anchor);
    });
    return found;
  };
  const order = (ids: number[]) =>
    new Map(ids.filter((id) => !kept.has(id)).map((id, at) => [id, at]));
  return {
    text,
    glyphs,
    nextId,
    enterAnchor: anchors(newIds, false),
    leaveAnchor: anchors(oldIds, true),
    enterOrder: order(newIds),
    leaveOrder: order(oldIds.toReversed()),
  };
}

/** The x a glyph is drawn at right now, mid-slide included. */
function drawnX(el: HTMLElement) {
  const { transform } = getComputedStyle(el);
  return transform && transform !== "none"
    ? new DOMMatrixReadOnly(transform).m41
    : 0;
}

/** Morphs one string into another: shared letters glide to their new place, new
 *  ones spring up, old ones drop away. */
export function TextMorph({ children: text }: { children: string }) {
  const reduce = Boolean(useReducedMotion());
  const [morph, setMorph] = useState(() => firstMorph(text));
  // Derived while rendering, so the new glyphs land in the same commit
  let current = morph;
  if (morph.text !== text) {
    current = nextMorph(morph, text);
    setMorph(current);
  }

  const rootRef = useRef<HTMLSpanElement>(null);
  const nodes = useRef(new Map<number, HTMLSpanElement>());
  const layout = useRef(new Map<number, number>());
  const [width, setWidth] = useState<number>();

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const origin = root.getBoundingClientRect().left;
    const next = new Map<number, number>();
    for (const glyph of current.glyphs) {
      const el = nodes.current.get(glyph.id);
      if (el)
        next.set(
          glyph.id,
          el.getBoundingClientRect().left - origin - drawnX(el),
        );
    }
    const before = layout.current;
    layout.current = next;
    setWidth(root.offsetWidth);
    if (reduce || before.size === 0) return;

    const travel = (id: number) => {
      const from = before.get(id);
      const to = next.get(id);
      return from === undefined || to === undefined ? 0 : to - from;
    };
    for (const glyph of current.glyphs) {
      const el = nodes.current.get(glyph.id);
      if (!el) continue;
      const anchor = current.enterAnchor.get(glyph.id);
      const from = before.has(glyph.id)
        ? drawnX(el) - travel(glyph.id)
        : anchor === undefined
          ? 0
          : -travel(anchor);
      if (Math.abs(from) > 0.5) animate(el, { x: [from, 0] }, SPRING_LAYOUT);
    }
    for (const [id, anchor] of current.leaveAnchor) {
      const el = nodes.current.get(id);
      const shift = travel(anchor);
      if (el && Math.abs(shift) > 0.5)
        animate(el, { x: drawnX(el) + shift }, SPRING_LAYOUT);
    }
  }, [current, reduce]);

  return (
    <motion.span
      initial={false}
      animate={width === undefined ? undefined : { width }}
      transition={reduce ? { duration: 0 } : SPRING_SWAP}
      className="inline-block whitespace-pre"
    >
      <span className="sr-only">{text}</span>
      <span
        ref={rootRef}
        aria-hidden="true"
        className="relative inline-flex whitespace-pre"
      >
        <AnimatePresence initial={false} mode="popLayout" custom={current}>
          {current.glyphs.map((glyph) => (
            <motion.span
              key={glyph.id}
              ref={(node: HTMLSpanElement | null) => {
                if (node) nodes.current.set(glyph.id, node);
                else nodes.current.delete(glyph.id);
              }}
              className="inline-block"
              custom={current}
              variants={{
                enter: { opacity: 0, y: reduce ? 0 : RISE },
                shown: (morph: Morph) => {
                  const delay = reduce
                    ? 0
                    : (morph.enterOrder.get(glyph.id) ?? 0) * STAGGER_IN;
                  return {
                    opacity: 1,
                    y: 0,
                    transition: {
                      y: { ...SPRING_LETTER, delay },
                      opacity: { ...FADE_IN, delay },
                    },
                  };
                },
                gone: (morph: Morph) => {
                  const delay = reduce
                    ? 0
                    : (morph.leaveOrder.get(glyph.id) ?? 0) * STAGGER_OUT;
                  return {
                    opacity: 0,
                    y: reduce ? 0 : RISE,
                    transition: {
                      y: { ...SPRING_LETTER, delay },
                      opacity: { ...FADE_OUT, delay },
                    },
                  };
                },
              }}
              initial="enter"
              animate="shown"
              exit="gone"
            >
              {glyph.char}
            </motion.span>
          ))}
        </AnimatePresence>
      </span>
    </motion.span>
  );
}
