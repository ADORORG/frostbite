import { inside, arrive, type Walker } from "./world/walker.ts";
import { liftDoor } from "./world/street.ts";

// The glass elevator up the plaza's spire to the penthouse: using its door rides the cab up the outside of the spire (five seconds,
// easing off at the top) and steps out into the penthouse; leaving the penthouse rides it back down to the plaza. Riding moves nothing
// the Road records.

export const liftSeconds = 5;

export interface Lift {
  up(time: number): void;
  // How far up the cab is (0 to 1) while it rides, or -1; at the end of a ride the walker steps out at the top or the bottom.
  frame(time: number): number;
  // Whether the walker came up by the elevator (and so goes back down by it).
  inTower(): boolean;
  down(time: number): void;
  reset(): void;
}

const ease = (u: number): number => u * u * (3 - 2 * u);

export function createLift(walker: Walker): Lift {
  let started = -1;
  let rising = true;
  let tower = false;
  return {
    down(time) {
      started = time;
      rising = false;
    },
    frame(time) {
      if (started < 0) return -1;
      const u = (time - started) / liftSeconds;
      if (u < 1) return rising ? ease(u) : 1 - ease(u);
      started = -1;
      tower = rising;
      if (rising) inside(walker, "home");
      else arrive(walker, "town", liftDoor[0], liftDoor[1], 0);
      return -1;
    },
    inTower: () => tower,
    reset() {
      started = -1;
      tower = false;
    },
    up(time) {
      started = time;
      rising = true;
    },
  };
}
