import { onPorch, pond, steps } from "./world/ground.ts";
import type { Walker } from "./fx/rubble.ts";
import { onRoad } from "./world/road.ts";
import { groundAt } from "./world/ground.ts";

// Where each of the lead's feet comes down, and on what: from how far they have gone, so it keeps time with how fast they go.
export interface Tread {
  readonly left: boolean;
  readonly on: "floor" | "paved" | "turf" | "water";
  readonly running: boolean;
  // How many steps ago the lead came out of the water (0 in it), up to a dozen.
  readonly wet: number;
}

const stride = 0.72;
const runStride = 1.05;
export const wetFor = 7;

export const inWater = (x: number, z: number): boolean =>
  Math.hypot((x - pond.x) / pond.wide, (z - pond.z) / pond.deep) < 0.9 &&
  groundAt(x, z) < pond.level;

export function createTreading(): (
  lead: Walker | null,
  dt: number,
) => Tread | null {
  let gone = 0;
  let left = false;
  let wet = 12;
  return (lead, dt) => {
    if (lead === null) return null;
    const speed = Math.hypot(lead.vx, lead.vz);
    // Taken somewhere in one go is not a stride.
    if (speed > 12) return null;
    gone += speed * dt;
    const running = speed > 1.75;
    if (gone < (running ? runStride : stride)) return null;
    gone = 0;
    left = !left;
    const { x, z } = lead;
    const outside = z < 0 || z > 14 || Math.abs(x) > 12;
    const on = !outside
      ? "floor"
      : inWater(x, z)
        ? "water"
        : onPorch(x, z) ||
            (Math.abs(x) < steps.wide && z < steps.from + 0.2 && z > -7.8) ||
            onRoad(x, z)
          ? "paved"
          : "turf";
    wet = on === "water" ? 0 : Math.min(12, wet + 1);
    return { left, on, running, wet };
  };
}
