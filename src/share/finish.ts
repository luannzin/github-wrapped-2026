// What a poster can be made of. `coat.ts` draws it.

export const FINISHES = ["matte", "foil", "chrome", "gold"] as const;
export type Finish = (typeof FINISHES)[number];

/** Where the light is when each one is at its best: in what is printed, and in
 *  the panel until something moves. From -1 to 1, with y down. */
export const BEST: Record<Finish, [x: number, y: number]> = {
  matte: [0, 0],
  foil: [0.1, -0.2],
  chrome: [0.1, -0.1],
  gold: [0, -0.2],
};
