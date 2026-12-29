import { Vector3 } from "three";

import { wallHeight } from "./world/house.ts";
import { frontAt, roofAt } from "./world/roof.ts";

// What is over the camera's head. Out in the open there is nothing; in the house every room has its ceiling, and no picture is ever taken from the
// far side of it, however far the player tips the view.

// How far under a ceiling the camera keeps (metres), and the nearest it is brought to a head, as a share of where it would stand.
const beneath = 0.35;
const nearest = 0.4;

const house = { x: 12, z: 14 } as const;

// How high the ceiling is over a spot (metres): nowhere at all, out of doors.
export function ceilingAt(x: number, z: number): number {
  if (Math.abs(x) > house.x || z > house.z || z < frontAt(x))
    return Number.POSITIVE_INFINITY;
  // The porch is under the roof's own lip; so is the office, which is open to it.
  if (z < 0 || (x > 3 && z < 7)) return roofAt(x, z) - 0.3;
  // The hall has a long low vault; the other rooms are at least as high as their walls.
  if (Math.abs(x) < 3) return wallHeight - 0.35 + 0.5 * Math.sqrt(9 - x * x);
  return wallHeight;
}

// Whether somebody there is in a room.
export const indoors = (x: number, z: number): boolean =>
  Math.abs(x) < house.x && z > 0 && z < house.z;

// Brings a camera at `at`, looking at `head`, down under the ceiling: in along its own line first, so it goes on looking down as the player asked,
// and only then lower.
export function underCeiling(
  at: Vector3,
  head: Vector3,
  ceiling: (x: number, z: number) => number,
): Vector3 {
  const cap = (spot: Vector3): number =>
    Math.max(head.y - 0.2, ceiling(spot.x, spot.z) - beneath);
  const over = at.y - cap(at);
  if (over <= 0) return at;
  const share = Math.max(nearest, 1 - over / Math.max(0.01, at.y - head.y));
  at.lerpVectors(head, at, share);
  at.y = Math.min(at.y, cap(at));
  return at;
}
