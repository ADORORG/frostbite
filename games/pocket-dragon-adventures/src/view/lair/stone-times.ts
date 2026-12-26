import { ticksPerSecond } from "../../rules/constants.ts";
import { babiesMoment, inMoment, stonesMoment } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";

// When each part of the loading floor's two films comes (seconds): the sockets turning up out of the floor and the stones heaving up after
// them, one after another, and the shapes lighting over the sockets; then, all home, the stones rocking, glowing through their cracks, and
// opening one by one, a hatchling out of each, a cheer all round, and the shells sinking away.
export const riseBeats = { each: 0.38, long: 1.5, signs: 3, up: 0.5 } as const;
export const hatchBeats = {
  cheer: 4.7,
  each: 0.75,
  opens: 2.1,
  runs: 7.2,
  sinks: 6.6,
} as const;

const momentSeconds = (state: PlayState, alpha: number): number =>
  (state.tick - state.momentAt + alpha) / ticksPerSecond;
export const stoneSeconds = (state: PlayState, alpha: number): number | null =>
  state.moment === stonesMoment && inMoment(state)
    ? momentSeconds(state, alpha)
    : null;
export const babySeconds = (state: PlayState, alpha: number): number | null =>
  state.moment === babiesMoment && inMoment(state)
    ? momentSeconds(state, alpha)
    : null;

// How far up stone `k` is, and how brightly the shape over socket `k` burns, that long into the first film (both 0 to 1).
const ease = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
export const risen = (s: number, k: number): number =>
  ease((s - riseBeats.up - riseBeats.each * k) / riseBeats.long);
export const signed = (s: number, k: number): number =>
  ease((s - riseBeats.signs - 0.45 * k) / 0.5);
// Seconds since stone `k` opened (less than nothing before).
export const openFor = (s: number, k: number): number =>
  s - hatchBeats.opens - hatchBeats.each * k;
