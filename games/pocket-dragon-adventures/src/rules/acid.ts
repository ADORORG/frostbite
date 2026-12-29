import { at, type Point, within } from "./geometry.ts";
import { hit } from "./harm.ts";
import type { PlayState } from "./types.ts";

// The acid pits in the ground outside Defu's Lair: open pools that eat at whatever stands in them. Hopped or flown over they do nothing;
// waded into, they burn, and go on burning until the dragon is out.
export const acidPits: readonly {
  readonly at: Point;
  readonly wide: number;
}[] = [
  { at: at(-7_600, -315_800), wide: 1_900 },
  { at: at(7_200, -312_600), wide: 1_600 },
  { at: at(14_000, -325_600), wide: 1_600 },
  { at: at(-9_200, -333_300), wide: 1_600 },
  { at: at(10_200, -334_000), wide: 1_350 },
];
// The edge is shallow: a paw on it is not in it.
export const acidEdge = 250;
export const acidHurt = 55;

export const inAcid = (state: PlayState): boolean =>
  state.phase === "lair" &&
  state.lair?.stage === 0 &&
  state.airborne === 0 &&
  acidPits.some((pit) => within(state, pit.at, pit.wide - acidEdge));

export const acidBurns = (state: PlayState): PlayState =>
  inAcid(state) ? hit(state, acidHurt) : state;
