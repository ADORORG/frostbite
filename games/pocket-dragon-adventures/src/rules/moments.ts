import { inScene } from "./guide.ts";
import { sealReach } from "./constants.ts";
import { at, within } from "./geometry.ts";
import { crossingBraziers, cryptBraziers, shrineGate } from "./level.ts";
import { fluteWhole } from "./relics.ts";
import type { PlayState } from "./types.ts";
import { shrineReady } from "./world.ts";

// The moments the Depths stop for, each played once (but the flute's call, every time): all four Crossing braziers burning; the crypt's
// three flames lit and the portcullis lifting; the flute made whole; another dragon answering the flute; and the shrine's seal burning
// open as the dragon comes near the gate with the shrine ready (the gate opens two thirds of the way in, and the banana bunch pours out). While one plays, the world
// and the dragon hold still and nothing hurts, as in the escape's opening scene, so the page can show it.
export type Moment = "none" | "fires" | "gate" | "flute" | "call" | "seal";
export const momentNames: readonly Moment[] = [
  "none",
  "fires",
  "gate",
  "flute",
  "call",
  "seal",
];
export const momentTicks: readonly number[] = [0, 105, 90, 75, 54, 165];
export const callMoment = 4;

const lengthOf = (moment: number): number => momentTicks[moment] ?? 0;
export const inMoment = (state: PlayState): boolean =>
  state.moment > 0 && state.tick - state.momentAt < lengthOf(state.moment);
export const momentOf = (state: PlayState): Moment =>
  inMoment(state) ? (momentNames[state.moment] ?? "none") : "none";

// The middle of the shrine gate's face onto the Crossing.
const shrineMiddle = at(
  Math.trunc((shrineGate.x0 + shrineGate.x1) / 2),
  shrineGate.z1,
);

const ready: readonly ((state: PlayState) => boolean)[] = [
  () => false,
  (state) => (state.lit & crossingBraziers) === crossingBraziers,
  (state) => (state.lit & cryptBraziers) === cryptBraziers,
  fluteWhole,
  () => false,
  (state) =>
    state.phase === "explore" &&
    shrineReady(state) &&
    within(state, shrineMiddle, sealReach),
];

// Starts the first moment that is due and has not yet played, unless one is playing or the eggs are hatching.
export function startMoments(state: PlayState): PlayState {
  if (state.phase === "hatching" || inMoment(state) || inScene(state))
    return state;
  const due = ready.findIndex(
    (now, moment) => (state.played & (1 << moment)) === 0 && now(state),
  );
  if (due < 0) return state;
  return {
    ...state,
    moment: due,
    momentAt: state.tick,
    played: state.played | (1 << due),
  };
}
