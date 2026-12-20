"use client";

import { type MotionValue, useReducedMotion } from "motion/react";
import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import { BEST, FINISHES, type Finish } from "./finish";
import { oops } from "./oops";
import type { Card } from "./picture";
import type { Parts, Press } from "./press";

/** The poster in the hand, over its picture: the light on it goes after the
 *  pointer, or the phone as it leans, and is never quite still. */
export function Lit({
  finish,
  card,
  peel,
  x,
  y,
  drift,
}: {
  finish: Finish;
  card: Card;
  /** Gets the poster apart. Only once: another poster is another `key`. */
  peel: () => Promise<Parts>;
  x: MotionValue<number>;
  y: MotionValue<number>;
  drift?: RefObject<number>;
}) {
  const calm = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const light = useRef(BEST[finish]);
  const lean = useRef([0, 0]);
  const [press, setPress] = useState<Press | null>(null);

  const lay = useEffectEvent(async (gone: () => boolean) => {
    const [{ inHand }, parts] = await Promise.all([import("./press"), peel()]);
    if (gone()) return;
    const press = inHand();
    if ((await press.lay(parts, card)) && !gone()) setPress(press);
  });
  useEffect(() => {
    let gone = false;
    // whoever flicks past it doesn't need it
    const timer = setTimeout(
      () => lay(() => gone).catch((error) => oops("light", error)),
      120,
    );
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!press || !host.current) return;
    const box = host.current;
    box.append(press.canvas);
    let frame = 0;
    const began = performance.now();
    const draw = (now: number) => {
      const wide = box.clientWidth * Math.min(2, devicePixelRatio);
      const [bx, by] = BEST[finish];
      const t = (now - began) / 1000;
      const [lx, ly] = light.current;
      const way = 1.7; // from one edge to the other
      const tx = bx + (x.get() - 0.5) * way + lean.current[0];
      const ty = by + (y.get() - 0.5) * way + lean.current[1];
      light.current = calm
        ? [bx, by]
        : [
            lx +
              (tx - (drift?.current ?? 0) + Math.sin(t * 0.9) * 0.2 - lx) *
                0.16,
            ly + (ty + Math.sin(t * 0.6) * 0.16 - ly) * 0.16,
          ];
      press.draw(finish, light.current, wide);
      if (!calm) frame = requestAnimationFrame(draw);
    };
    draw(began);
    return () => cancelAnimationFrame(frame);
  }, [press, finish, calm, x, y, drift]);

  useEffect(() => {
    // an iPhone would ask for it, and a question is too much for a shine
    if (calm || "requestPermission" in (window.DeviceOrientationEvent ?? {}))
      return;
    let start: [number, number] | undefined;
    const feel = ({ gamma, beta }: DeviceOrientationEvent) => {
      if (gamma === null || beta === null) return;
      start ??= [gamma, beta];
      lean.current = [gamma - start[0], beta - start[1]].map((way) =>
        Math.max(-1, Math.min(1, way / 30)),
      );
    };
    window.addEventListener("deviceorientation", feel);
    return () => window.removeEventListener("deviceorientation", feel);
  }, [calm]);

  return (
    <div
      ref={host}
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-xl transition-opacity duration-200 [&>canvas]:size-full ${press ? "" : "opacity-0"}`}
    />
  );
}

const LOOKS: Record<Finish, string> = {
  matte: "var(--ink)",
  foil: "linear-gradient(135deg, #ff7ac8, #ffd84d 28%, #7dffb0 50%, #6ac8ff 72%, #c08bff)",
  chrome:
    "linear-gradient(155deg, #fff 8%, #b9c0c8 34%, #5d656e 48%, #eef1f4 54%, #8d959e 82%, #dfe4e9)",
  gold: "linear-gradient(155deg, #fff2c2 6%, #f2ba4a 36%, #8a5a12 50%, #ffdf8a 57%, #c98a26)",
};

/** What to make the posters of. The one they pick opens its eyes. */
export function Finishes({
  finish,
  onFinish,
  words,
}: {
  finish: Finish;
  onFinish: (finish: Finish) => void;
  words: Record<Finish | "name", string>;
}) {
  const name = useId();
  return (
    <fieldset className="grid grid-cols-4">
      <legend className="sr-only">{words.name}</legend>
      {FINISHES.map((one) => (
        <label
          key={one}
          className="relative flex cursor-pointer select-none flex-col items-center gap-1.5 rounded-xl py-1 font-bold text-sm tight:text-xs"
        >
          <input
            type="radio"
            name={name}
            checked={one === finish}
            onChange={() => onFinish(one)}
            className="peer sr-only"
          />
          <span
            aria-hidden
            style={{ background: LOOKS[one] }}
            className="group flex size-10 items-center justify-center gap-1.5 rounded-xl shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15)] ring-(--ink) ring-offset-(--ground) ring-offset-3 transition-[scale,box-shadow] duration-200 peer-checked:ring-3 peer-focus-visible:outline-3 peer-focus-visible:outline-(--ink) peer-focus-visible:outline-offset-8 motion-safe:peer-active:scale-96 tight:size-9 peer-checked:*:scale-y-100"
          >
            <Eye dark={one !== "matte"} />
            <Eye dark={one !== "matte"} />
          </span>
          {words[one]}
        </label>
      ))}
    </fieldset>
  );
}

const Eye = ({ dark }: { dark: boolean }) => (
  <span
    className={`h-2.5 w-2 scale-y-0 rounded-[2px] transition-[scale] duration-150 ${dark ? "bg-[#14110f]" : "bg-(--ground)"}`}
  />
);
