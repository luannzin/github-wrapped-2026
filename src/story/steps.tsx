import { type KeyboardEvent, type PointerEvent, useState } from "react";

/** How big each square is by how far it is from the one picked. */
const BULGE = [1.75, 1.3];

/** A little square per screen, and the ones already seen are full. A tap goes to
 *  one, and a finger that slides over them reads their names before it lets go.
 *  On a keyboard the arrows do the same. */
export function Steps({
  names,
  at,
  label,
  say,
  onPick,
  onGo,
}: {
  names: string[];
  at: number;
  label: string;
  /** "Biggest day, 2 of 13" */
  say: (step: { name: string; at: string; of: string }) => string;
  /** Another one under the finger. A mouse that only passes by is silent. */
  onPick: (step: number) => void;
  onGo: (step: number, from: { x: number; y: number }) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const on = picked ?? at;
  const last = names.length - 1;

  /** The one under the pointer, or none when it was dragged away to give up. */
  function under({ currentTarget, clientX, clientY }: PointerEvent) {
    const { left, top, width, bottom } = currentTarget.getBoundingClientRect();
    if (clientY < top - 40 || clientY > bottom + 40) return null;
    const step = Math.floor(((clientX - left) / width) * names.length);
    return Math.min(last, Math.max(0, step));
  }

  function pick(event: PointerEvent) {
    const step = under(event);
    if (step === picked) return;
    setPicked(step);
    if (step !== null && event.buttons) onPick(step);
  }

  function walk(event: KeyboardEvent) {
    const way = { ArrowLeft: -1, ArrowRight: 1, Home: -last, End: last }[
      event.key
    ];
    if (!way) return;
    event.preventDefault();
    const to = Math.min(last, Math.max(0, on + way));
    event.currentTarget.querySelectorAll("button")[to].focus();
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: nothing here is a field
    <div
      role="group"
      aria-label={label}
      className="relative flex h-11 shrink-0 cursor-pointer touch-none select-none"
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button) return; // a second finger, a right click
        event.preventDefault(); // the focus of a tap would open the name again
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={(event) => event.isPrimary && pick(event)}
      onPointerUp={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const step = under(event);
        setPicked(null);
        if (step !== null) onGo(step, { x: event.clientX, y: event.clientY });
      }}
      onPointerLeave={() => setPicked(null)}
      onPointerCancel={() => setPicked(null)}
      onKeyDown={walk}
      onBlur={() => setPicked(null)}
    >
      {names.map((name, step) => (
        <button
          key={name}
          type="button"
          aria-label={say({
            name,
            at: String(step + 1),
            of: String(names.length),
          })}
          aria-current={step === at ? "step" : undefined}
          tabIndex={step === on ? 0 : -1}
          onFocus={() => setPicked(step)}
          onClick={(event) => {
            if (event.detail) return; // a pointer, which already let go up there
            const box = event.currentTarget.getBoundingClientRect();
            setPicked(null);
            onGo(step, { x: box.left + box.width / 2, y: box.bottom });
          }}
          className="grid w-3 cursor-pointer place-items-center rounded-sm min-[24rem]:w-3.5 sm:w-6"
        >
          <span
            className={`size-2 rounded-[2px] bg-(--ink) motion-safe:transition-[opacity,scale] motion-safe:duration-150 sm:size-2.5 ${step > on ? "opacity-25" : ""}`}
            style={{
              scale:
                picked === null
                  ? step === at
                    ? 1.4
                    : 1
                  : (BULGE[Math.abs(step - picked)] ?? 1),
            }}
          />
        </button>
      ))}
      {picked !== null && (
        <span
          aria-hidden
          // clear of the focus ring or of the finger on the squares, and cut out of
          // the title under it
          className="land pointer-events-none absolute top-full mt-3.5 -translate-x-1/2 whitespace-nowrap rounded-lg bg-(--ink) px-2.5 py-1 font-bold text-(--ground) text-sm ring-(--ground) ring-6 pointer-coarse:mt-7"
          style={{ left: `${((picked + 0.5) / names.length) * 100}%` }}
        >
          {names[picked]}
        </span>
      )}
    </div>
  );
}
