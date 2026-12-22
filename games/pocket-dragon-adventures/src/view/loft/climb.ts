import { ticksPerSecond } from "../../rules/constants.ts";
import { climbMoment, inMoment } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import { ease } from "../beast/stance.ts";

// The dragon on the vines: how high above where the rules have it (metres), how far up on end, and its stride hand over hand. It leaves one
// place in the first half of the climb and comes out into the other in the second; null when it is not climbing.
export interface Climbing {
  readonly high: number;
  readonly upright: number;
  readonly stride: number;
}

const turnAt = 1.5;
const outBy = 1.25;

export function climbOf(state: PlayState, alpha: number): Climbing | null {
  if (state.moment !== climbMoment || !inMoment(state)) return null;
  const s = (state.tick - state.momentAt + alpha) / ticksPerSecond;
  const first = state.climbing > 0;
  // Whether it is on its way up.
  const up = first ? state.climbing === 1 : state.aloft;
  const stride = (up ? 1 : -1) * s * 7;
  if (first)
    return {
      high: up ? 5.6 * ease(s / turnAt) : -2.2 * ease(s / turnAt),
      stride,
      upright: Math.min(1, s / 0.3),
    };
  const t = Math.min(1, (s - turnAt) / outBy);
  return {
    high: up ? -2.2 * (1 - ease(t)) : 5.2 * (1 - ease(t)),
    stride,
    upright: 1 - ease((t - 0.7) / 0.3),
  };
}
