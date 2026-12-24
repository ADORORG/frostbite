import { Vector3 } from "three";

import { groundAt } from "../ground.ts";
import { along, type Way, wayOf } from "./spine.ts";

// How the great snake comes up. Its head breaks out of the hilltop behind where the family stands to face it, goes up, over in an arch and down
// the far side, runs right round the hill close to the grass (past the family), climbs onto its own coil, and at the last rears up over it
// to look at them. All the rest of it follows out of the ground the same way, and it ends lying along the whole of that way.
export const centre = new Vector3(0, groundAt(0, -18), -18);

const deg = Math.PI / 180;
interface Place {
  readonly at: Vector3;
  readonly up: Vector3;
}
// A place measured from the hilltop, `lift` over the grass there (or over the hilltop, for what stands on nothing).
const over = (
  x: number,
  lift: number,
  z: number,
  up: readonly [number, number, number],
  onGrass = false,
): Place => ({
  at: new Vector3(
    centre.x + x,
    (onGrass ? groundAt(centre.x + x, centre.z + z) : centre.y) + lift,
    centre.z + z,
  ),
  up: new Vector3(...up).normalize(),
});
const round = (angle: number, far: number, lift: number): Place =>
  over(
    Math.cos(angle * deg) * far,
    lift,
    Math.sin(angle * deg) * far,
    [Math.cos(angle * deg) * 0.12, 1, Math.sin(angle * deg) * 0.12],
    true,
  );
const steps = (from: number, to: number, by: number): readonly number[] =>
  Array.from(
    { length: Math.floor((to - from) / by) + 1 },
    (_, k) => from + k * by,
  );

// Where it breaks out.
export const hole = { x: 0.7, z: -0.5 } as const;

export function risingWay(): Way {
  return wayOf([
    over(hole.x, -14, hole.z, [0, 0, 1]),
    over(hole.x, -8, hole.z, [0, 0, 1]),
    over(hole.x, -3, hole.z, [0, 0, 1]),
    over(hole.x, 0.4, hole.z, [0, 0, 1]),
    over(hole.x, 2.5, hole.z - 0.1, [0, 0.25, 1]),
    over(hole.x + 0.02, 4.1, hole.z - 0.75, [0, 0.8, 0.8]),
    over(hole.x + 0.08, 4.75, hole.z - 1.95, [0, 1, 0]),
    over(hole.x + 0.2, 4.1, hole.z - 3.15, [0.1, 0.8, -0.8]),
    over(hole.x + 0.5, 2.55, hole.z - 3.8, [0.2, 0.5, -1]),
    over(hole.x + 1.35, 1.25, hole.z - 3.75, [0.1, 0.95, -0.5]),
    ...steps(-42, 222, 22).map((a) => round(a, 3.95, 0.62)),
    // Through its own arch, and up onto its own coil, over the front of it.
    over(-1.5, 0.64, -3.05, [0, 1, 0], true),
    over(0.1, 0.66, -2.62, [0, 1, 0], true),
    over(1.55, 0.85, -2.2, [0, 1, 0], true),
    round(338, 2.7, 1.35),
    round(360, 2.75, 1.8),
    ...steps(382, 492, 22).map((a) => round(a, 2.75, 1.88)),
    round(514, 2.6, 2.05),
    // And up, its back to the hill and its face to the family.
    over(-2.45, 2.6, 0.1, [-0.35, 0.85, -0.6]),
    over(-1.95, 3.5, -0.75, [-0.15, 0.4, -1]),
    over(-1.25, 4.85, -0.85, [0, 0.12, -1]),
    over(-0.6, 6.1, 0.0, [0, 0.55, -0.85]),
    over(-0.25, 6.6, 1.35, [0, 1, -0.2]),
    over(-0.1, 6.3, 2.7, [0, 1, 0.25]),
  ]);
}

// How far along it the head has come, `since` seconds after it begins: the ground shakes; it breaks out, all in a rush; hangs there a
// moment at the top; pours down and round the hill; and rears up, slower and slower.
export const risingLasts = 12.5;
const beats: readonly (readonly [number, number])[] = [
  [0, -1.5],
  [1.1, -0.6],
  [2.4, 5.4],
  [3.2, 7],
  [5, 17],
  [7.4, 33],
  [9.6, 46],
  [11, 52],
  [risingLasts, 1],
];
// Where the hole is along the way (what lies before it is still under the ground).
const below = 14;

export function headAt(since: number, long: number): number {
  const whole = long - below;
  const stops = beats.map(([t, far]): readonly [number, number] => [
    t,
    t === risingLasts ? whole : Math.min(far, whole - 1.5),
  ]);
  const last = stops[stops.length - 1];
  if (last !== undefined && since >= last[0]) return long;
  const k = Math.max(0, stops.findIndex(([t]) => t > since) - 1);
  const slope = (i: number): number => {
    const [a, b] = [stops[i - 1], stops[i + 1]];
    return a === undefined || b === undefined
      ? 0
      : (b[1] - a[1]) / (b[0] - a[0]);
  };
  const [from, to] = [stops[k], stops[k + 1]];
  if (from === undefined || to === undefined) return below;
  const wide = to[0] - from[0];
  const t = Math.max(0, Math.min(1, (since - from[0]) / wide));
  // Eased through each, and never back on itself.
  const [t2, t3] = [t * t, t * t * t];
  const far =
    (2 * t3 - 3 * t2 + 1) * from[1] +
    (t3 - 2 * t2 + t) * wide * slope(k) +
    (3 * t2 - 2 * t3) * to[1] +
    (t3 - t2) * wide * slope(k + 1);
  return below + far;
}

// Where each part of it is once it lies along its way, moving as it lies: a slow wave goes down it from side to side, and its raised neck
// sways.
const [side, ahead, probe] = [new Vector3(), new Vector3(), new Vector3()];
export function lie(
  way: Way,
  far: number,
  head: number,
  time: number,
  at: Vector3,
  up: Vector3,
): void {
  along(way, far, at, up);
  along(way, far + 0.2, probe, ahead);
  ahead.copy(probe).sub(at).normalize();
  side.crossVectors(up, ahead).normalize();
  const reared = Math.max(0, Math.min(1, (far - (way.long - 9)) / 7));
  // On the ground it goes from side to side as it goes; in the air, hardly.
  const low = Math.max(0, 1 - Math.max(0, at.y - centre.y - 1.2) / 1.6);
  at.addScaledVector(
    side,
    0.13 * low * Math.sin(far * 0.9 - time * 1.15) +
      reared * 0.32 * Math.sin(time * 0.55 - (head - far) * 0.22),
  );
  at.addScaledVector(up, reared * 0.1 * Math.sin(time * 0.9 - far * 0.3));
}
