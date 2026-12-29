import { ticksPerSecond } from "../../rules/constants.ts";
import { bossMoment, doorMoment, inMoment } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import { ease } from "../beast/stance.ts";

// How tall each floor of the Lair is (metres), and the ride up from one to the next: a disc that floats up through the floor above with the
// dragon on it, in the moment that begins the next floor.
export const storey = 10;
const rides = { [bossMoment]: 2.4, [doorMoment]: 2.9 } as const;

// How far through the ride it is (0 to 1), or null when there is none.
export function ridden(state: PlayState, alpha: number): number | null {
  const stage = state.lair?.stage ?? 0;
  if (state.phase !== "lair" || stage < 2 || !inMoment(state)) return null;
  const long =
    state.moment === bossMoment
      ? rides[bossMoment]
      : state.moment === doorMoment
        ? rides[doorMoment]
        : null;
  if (long === null) return null;
  const s = (state.tick - state.momentAt + alpha) / ticksPerSecond;
  return s > long + 0.3 ? null : ease(s / long);
}
// How far below its floor the dragon still is (metres).
export function lowOf(state: PlayState, alpha: number): number {
  const t = ridden(state, alpha);
  return t === null ? 0 : storey * (1 - t);
}
