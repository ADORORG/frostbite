import { ticksPerSecond } from "./rules/constants.ts";
import type { Point } from "./rules/geometry.ts";
import { eggs } from "./rules/level.ts";
import { climbMoment, inMoment, momentTicks } from "./rules/moments.ts";
import type { PlayState } from "./rules/types.ts";

// Where the quest goes on from the secret garden, once the dragon has been back down in the Depths for nine seconds: to the Heart Egg. The
// view lights arrows along the way there, and the dragon says to follow them.
export const arrowsAfter = 9 * ticksPerSecond;

export function onward(state: PlayState): Point | null {
  const heart = eggs[2];
  if (
    heart === undefined ||
    state.phase !== "explore" ||
    state.aloft ||
    state.climbs < 2 ||
    inMoment(state) ||
    state.tick - state.momentAt < (momentTicks[climbMoment] ?? 0) + arrowsAfter
  )
    return null;
  return { x: heart.x, z: heart.z + 1_700 };
}
