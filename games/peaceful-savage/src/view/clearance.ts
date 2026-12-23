import { Vector3 } from "three";

import type { Box } from "../rules/geometry.ts";

// What keeps the camera out of things: the walls (seen from above, made a little thicker) and the ground, which rises on the hill.

// How far along a line from `from` to `to` (0 to 1) it first meets a wall, made a little thicker; 1 when it meets none.
export function clearance(
  from: Vector3,
  to: Vector3,
  walls: readonly Box[],
  pad = 0.3,
): number {
  let first = 1;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  for (const wall of walls) {
    const x0 = wall.x0 / 1000 - pad;
    const x1 = wall.x1 / 1000 + pad;
    const z0 = wall.z0 / 1000 - pad;
    const z1 = wall.z1 / 1000 + pad;
    let enter = 0;
    let leave = 1;
    for (const [start, step, low, high] of [
      [from.x, dx, x0, x1],
      [from.z, dz, z0, z1],
    ] as const) {
      if (Math.abs(step) < 1e-9) {
        if (start < low || start > high) leave = -1;
        continue;
      }
      const a = (low - start) / step;
      const b = (high - start) / step;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    if (enter <= leave && leave > 0 && enter > 0)
      first = Math.min(first, enter);
  }
  return first;
}

// How far to lift a camera at `at`, looking at `head`, so that it stands at least half a metre over the ground beneath it and its line
// to the head runs clear of the ground on the way (a camera behind someone walking down the hill would otherwise sink into it).
export function overGround(
  at: Vector3,
  head: Vector3,
  ground: (x: number, z: number) => number,
): number {
  let lift = ground(at.x, at.z) + 0.5 - at.y;
  const on = new Vector3();
  for (const along of [0.25, 0.5, 0.75]) {
    on.copy(at).lerp(head, along);
    lift = Math.max(lift, (ground(on.x, on.z) + 0.3 - on.y) / (1 - along));
  }
  return Math.max(0, lift);
}

// How solid to draw someone who may stand between the camera and whom it looks at (1 solid, down to nothing): they thin out as they come
// into the way, or so near the camera that they fill it. `at` is where they stand and `high` how tall they are.
export function solidness(
  camera: Vector3,
  toward: Vector3,
  at: Vector3,
  high: number,
): number {
  const line = toward.clone().sub(camera);
  const long = line.length();
  if (long < 1e-6) return 1;
  line.divideScalar(long);
  const heart = at
    .clone()
    .add(new Vector3(0, high * 0.6, 0))
    .sub(camera);
  const along = heart.dot(line);
  const aside = Math.hypot(heart.x - line.x * along, heart.z - line.z * along);
  const between = along > -0.1 && along < long - 0.35;
  const inWay = between ? Math.max(0, Math.min(1, (0.46 - aside) / 0.1)) : 0;
  const near = Math.max(0, Math.min(1, (0.8 - heart.length()) / 0.12));
  return 1 - Math.max(inWay, near);
}
