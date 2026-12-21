import { at, within } from "./geometry.ts";
import type { PlayState } from "./types.ts";

// The satchel of $DUN: a big leather bag bursting with coins, tucked in a corner of the shrine beside the Heart Egg's nest, picked up by
// walking over it (on the way to the egg, or as the Depths start to fall). It scores two hundred and fifty, and the page counts its $DUN
// (a tally kept only in the game).
export const satchelSpot = at(4_600, -44_600);
export const satchelReach = 700;

export function gatherSatchel(state: PlayState): PlayState {
  if (
    state.satchel ||
    state.phase === "out" ||
    state.phase === "hatching" ||
    !within(state, satchelSpot, satchelReach)
  )
    return state;
  return { ...state, satchel: true };
}
