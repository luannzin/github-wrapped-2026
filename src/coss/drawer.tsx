"use client";

// coss ui: Drawer, as a bottom sheet only, on Base UI's drawer: it follows the
// finger, and a flick down closes it. It wears --ground with --ink on it, and
// what is behind it fades into --ink: given the page's colours the other way
// round, the page's own ground, as the panel of a wide screen does.

import { Drawer } from "@base-ui/react/drawer";
import { useReducedMotion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";

// the iOS sheet's curve; a flick out goes as fast as it was thrown
const MOVE =
  "duration-450 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)] data-swiping:duration-0";

export function Sheet({
  open,
  onClose,
  onGone,
  label,
  style,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Once it is all the way out. */
  onGone: () => void;
  label: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  // with less motion it fades where it is, and still goes with the finger
  const away = useReducedMotion()
    ? "data-ending-style:opacity-0 data-starting-style:opacity-0"
    : "data-ending-style:transform-[translateY(100%)] data-starting-style:transform-[translateY(100%)]";
  return (
    <Drawer.Root
      open={open}
      onOpenChange={(next) => !next && onClose()}
      onOpenChangeComplete={(next) => !next && onGone()}
      swipeDirection="down"
    >
      <Drawer.Portal style={style}>
        <Drawer.Backdrop
          className={`fixed inset-0 z-50 bg-(--ink)/80 opacity-[calc(1-var(--drawer-swipe-progress))] transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0 ${MOVE}`}
        />
        <Drawer.Viewport className="fixed inset-0 z-50 grid touch-none grid-rows-[1fr_auto] pt-[max(0.5rem,env(safe-area-inset-top,0px))]">
          <Drawer.Popup
            aria-label={label}
            // the colour goes on under it, for a sheet pulled up past its top
            className={`relative row-start-2 flex max-h-full min-h-0 w-full touch-none flex-col rounded-t-4xl bg-(--ground) pb-[env(safe-area-inset-bottom,0px)] text-(--ink) outline-none transition-[transform,opacity] will-change-transform transform-[translateY(var(--drawer-swipe-movement-y))] after:absolute after:inset-x-0 after:top-full after:h-12 after:bg-(--ground) data-swiping:select-none ${away} ${MOVE}`}
          >
            <div
              aria-hidden
              className="mx-auto mt-3 h-1.5 w-10 shrink-0 rounded-full bg-current opacity-25"
            />
            <div className="min-h-0 touch-auto overflow-y-auto overscroll-contain">
              {children}
            </div>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
