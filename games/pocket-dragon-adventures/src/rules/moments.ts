import { inScene } from "./guide.ts";
import { sealReach } from "./constants.ts";
import { at, within } from "./geometry.ts";
import { crossingBraziers, cryptBraziers, shrineGate } from "./level.ts";
import { fluteWhole } from "./relics.ts";
import type { PlayState } from "./types.ts";
import { shrineReady } from "./world.ts";

// The moments the Depths stop for, each played once (but the flute's call, every time): all four Crossing braziers burning; the crypt's
// three flames lit and the portcullis lifting; the flute made whole; another dragon answering the flute; and the shrine's seal burning
// open as the dragon comes near the gate with the shrine ready (the gate opens two thirds of the way in, and the banana bunch pours out).
// Two more are begun by the dragon's own reach (`act.ts`): a rune stone read through its own eyes, one for each stone and as long as its
// words take; a clue scroll read the same way as it is picked up; and the Depths shaking as each of the two wandering eggs is lifted, the second worse than the first, while the dragon says
// what it means. While one plays, the world and the dragon hold still and nothing hurts, as in the escape's opening scene, so the page can
// show it. Those the dragon begins may be cut short by reaching again.
export type Moment =
  | "none"
  | "fires"
  | "gate"
  | "flute"
  | "call"
  | "seal"
  | "read"
  | "shake"
  | "scroll";
export const momentNames: readonly Moment[] = [
  "none",
  "fires",
  "gate",
  "flute",
  "call",
  "seal",
  "read",
  "read",
  "read",
  "shake",
  "shake",
  "scroll",
  "scroll",
  "scroll",
  "scroll",
  "scroll",
  "scroll",
];
export const momentTicks: readonly number[] = [
  0, 105, 90, 75, 54, 165, 171, 219, 219, 165, 180, 228, 246, 174, 264, 192,
  237,
];
export const callMoment = 4;
// The first of the three stones' moments, and the first of the two eggs'.
export const readMoment = 6;
export const shakeMoment = 9;
// The first of the six scrolls'.
export const scrollMoment = 11;
// How long one of those plays before it may be cut short.
const leastTicks = 18;

const lengthOf = (moment: number): number => momentTicks[moment] ?? 0;
export const inMoment = (state: PlayState): boolean =>
  state.moment > 0 && state.tick - state.momentAt < lengthOf(state.moment);
export const momentOf = (state: PlayState): Moment =>
  inMoment(state) ? (momentNames[state.moment] ?? "none") : "none";

// Whether the dragon may cut short the moment playing, and the state once it has.
export const mayCut = (state: PlayState): boolean =>
  inMoment(state) &&
  state.moment >= readMoment &&
  state.tick - state.momentAt >= leastTicks;
export const cutMoment = (state: PlayState): PlayState => ({
  ...state,
  momentAt: state.tick - lengthOf(state.moment),
});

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

// A scroll just picked up is read there and then, while the dragon explores and nothing else has it holding still.
export function readScroll(before: PlayState, after: PlayState): PlayState {
  const fresh = after.scrolls & ~before.scrolls;
  if (fresh === 0 || after.phase !== "explore" || inMoment(before))
    return after;
  const index = Math.trunc(Math.log2(fresh));
  return { ...after, moment: scrollMoment + index, momentAt: after.tick };
}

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
