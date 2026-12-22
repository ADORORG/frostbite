import type { PlayState } from "../rules/types.ts";

// When the hatching's steps happen, in seconds from the eggs going in: one after another (`apart`) each floats up out of the bubble, turns to
// light and is gone, and comes together again out of light in the pod, as the dragon did when it beamed in; then they rock, crack, and the
// hatchlings are out.
export const hatchTimes = {
  apart: 0.35,
  crack: 5.2,
  dissolve: 0.95,
  form: 1.75,
  gone: 1.6,
  out: 5.7,
  rock: 3.8,
} as const;

// How far into the hatching the picture is, in seconds: -1 before it, -2 once it is over.
export function hatchClock(): (state: PlayState, seconds: number) => number {
  let since = Number.NaN;
  return (state, seconds) => {
    if (state.phase !== "hatching") since = Number.NaN;
    else if (Number.isNaN(since)) since = seconds;
    if (!Number.isNaN(since)) return seconds - since;
    return state.bornTick >= 0 ? -2 : -1;
  };
}
