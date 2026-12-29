import { ticksPerSecond } from "../rules/constants.ts";
import type { PlayState } from "../rules/types.ts";
import { goalOf, wayOn } from "./compass.ts";

// When the player stands still for nine seconds with somewhere to go, the way there is shown: two arrows of light on the ground, and Sparky,
// once he is found, tugging that way. They go as soon as the lead has set off the right way, and do not come back until the lead has stood
// still for another nine seconds. Doing something (anything at all) counts as not standing still. It reads the state only, by its ticks, so a
// paused game does not count, and it changes nothing in the rules.
export const stallTicks = ticksPerSecond * 9;
const near = 2_500;
// How nearly the right way they must walk (in radians either side of it), and for how long.
const rightWay = 0.95;
const rightFor = 12;

export interface Nudge {
  // Whether the way is shown now; `resting` while the lead sits down or looks at something, which is not being lost.
  update(state: PlayState, resting?: boolean): boolean;
}

// Whether the lead walks more or less the way on.
function rightly(state: PlayState): boolean {
  const way = wayOn(state);
  if (way === null || state.moving < 0) return false;
  // The rules' way 0 is north (-z), and they go round clockwise.
  const turn = (state.moving / 16) * Math.PI * 2;
  const walking = Math.atan2(Math.sin(turn), -Math.cos(turn));
  const off = Math.atan2(Math.sin(walking - way), Math.cos(walking - way));
  return Math.abs(off) < rightWay;
}

export function createNudge(): Nudge {
  let stood = -1;
  let last = -1;
  let heard = -1;
  let going = 0;
  let shown = false;
  return {
    update(state, resting = false) {
      const { news, tick } = state;
      const goal = goalOf(state);
      const lost =
        goal !== null &&
        Math.hypot(goal.x - state.x, goal.z - state.z) > near &&
        state.moment === null &&
        !resting;
      const did = news !== null && news.tick !== heard;
      if (news !== null) heard = news.tick;
      if (!lost || did || tick < last || stood < 0) {
        shown = false;
        going = 0;
        stood = tick;
      } else if (state.moving >= 0) {
        stood = tick;
        going = rightly(state) ? going + tick - last : 0;
        if (going >= rightFor) shown = false;
      } else {
        going = 0;
        if (tick - stood >= stallTicks) shown = true;
      }
      last = tick;
      return shown;
    },
  };
}
