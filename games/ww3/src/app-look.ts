import { turnTo } from "./world/street.ts";
import { facing, north, type Walker } from "./world/walker.ts";

// Which way the camera looks while walking. Outdoors it swings round behind the walker as they go (on a slower spring than their body,
// so a sharp turn shows them side on for a moment), so what is in front of them is in the picture; the player can turn it and tip it as
// they like, and it stays as they put it for a while before it drifts back behind; and it jumps straight behind them when they step out of
// a door or off the metro. Indoors it looks north, into the room.

export interface Look {
  now(): number;
  // How far down it looks (radians; under nothing: up).
  tilt(): number;
  follow(walker: Walker, dt: number, turned?: readonly [number, number]): void;
  reset(): void;
}

const level = 0.2;
const lowest = -0.34;
const highest = 1.05;
// How long a view the player has turned is left alone (seconds).
const leaves = 2.6;

export function createLook(): Look {
  let look = north;
  let tilt = level;
  let was = "";
  let x = 0;
  let z = 0;
  let alone = 0;
  return {
    follow(walker, dt, [across, up] = [0, 0]) {
      const jumped = Math.hypot(walker.x - x, walker.z - z) > 8;
      x = walker.x;
      z = walker.z;
      if (walker.where !== "town") {
        look = north;
        tilt = level;
      } else if (was !== "town" || jumped) {
        look = facing(walker.yaw);
        tilt = level;
        alone = 0;
      } else {
        if (across !== 0 || up !== 0) alone = leaves;
        look += across;
        tilt = Math.max(lowest, Math.min(highest, tilt - up));
        alone = Math.max(0, alone - dt);
        if (walker.moving && alone === 0) {
          // Coming toward the camera it does not swing round, so the player can walk back the way they came.
          const off = turnTo(look, facing(walker.yaw));
          const behind = Math.abs(off) > 2.4 ? 0.25 : 1;
          look += off * behind * (1 - Math.exp(-dt * 1.8));
          tilt += (level - tilt) * (1 - Math.exp(-dt * 0.8));
        }
      }
      was = walker.where;
    },
    now: () => look,
    reset() {
      look = north;
      tilt = level;
      was = "";
      alone = 0;
    },
    tilt: () => tilt,
  };
}
