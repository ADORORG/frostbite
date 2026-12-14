import { bodyRadius } from "./constants.ts";

// The sixteen headings the dragon can face or walk, as steps of a thousand: 0 is north (deeper into the Forgotten Depths, -z), and they go
// round clockwise (4 is east, +x). They are written out, never worked out with sine, so every engine walks the dragon the same way.
export const headings: readonly (readonly [number, number])[] = [
  [0, -1000],
  [383, -924],
  [707, -707],
  [924, -383],
  [1000, 0],
  [924, 383],
  [707, 707],
  [383, 924],
  [0, 1000],
  [-383, 924],
  [-707, 707],
  [-924, 383],
  [-1000, 0],
  [-924, -383],
  [-707, -707],
  [-383, -924],
];

export const headingCount = headings.length;

export interface Point {
  readonly x: number;
  readonly z: number;
}

// A box on the floor plan, from its north-west corner (x0, z0) to its south-east one (x1, z1).
export interface Box {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}

export const box = (x0: number, z0: number, x1: number, z1: number): Box => ({
  x0,
  x1,
  z0,
  z1,
});

export const at = (x: number, z: number): Point => ({ x, z });

// Whether a point lies inside a box shrunk by `margin` on every side (so a body of that radius standing there is wholly inside it).
export const inside = (point: Point, area: Box, margin = bodyRadius): boolean =>
  point.x >= area.x0 + margin &&
  point.x <= area.x1 - margin &&
  point.z >= area.z0 + margin &&
  point.z <= area.z1 - margin;

// Whether a body of `radius` standing at a point would touch a box.
export const touches = (
  point: Point,
  solid: Box,
  radius = bodyRadius,
): boolean =>
  point.x > solid.x0 - radius &&
  point.x < solid.x1 + radius &&
  point.z > solid.z0 - radius &&
  point.z < solid.z1 + radius;

// The square of the distance between two points, in whole millimetres: compared with a reach squared, so no root is ever taken.
export const distanceSquared = (a: Point, b: Point): number =>
  (a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z);

export const within = (a: Point, b: Point, reach: number): boolean =>
  distanceSquared(a, b) <= reach * reach;

// One step of `size` toward a heading, from a point.
export function stepFrom(from: Point, heading: number, size: number): Point {
  const [hx, hz] = headings[
    ((heading % headingCount) + headingCount) % headingCount
  ] ?? [0, 0];
  return {
    x: from.x + Math.trunc((size * hx) / 1000),
    z: from.z + Math.trunc((size * hz) / 1000),
  };
}

// Whether `target` lies in the cone a heading looks down: no further than `reach`, and within the cone whose half-angle has cosine
// `cone` (out of a thousand). Worked in whole numbers: the dot product against the heading, squared, against the distance squared.
export function inCone(
  from: Point,
  heading: number,
  target: Point,
  reach: number,
  cone: number,
): boolean {
  const dx = target.x - from.x;
  const dz = target.z - from.z;
  const far = dx * dx + dz * dz;
  if (far > reach * reach) return false;
  if (far === 0) return true;
  const [hx, hz] = headings[
    ((heading % headingCount) + headingCount) % headingCount
  ] ?? [0, 0];
  const dot = dx * hx + dz * hz;
  if (dot <= 0) return false;
  // dot / (1000 * |d|) >= cone / 1000, squared: dot² >= cone² * |d|².
  return dot * dot >= cone * cone * far;
}

// The heading from one point to another, the nearest of the sixteen; used by the bots and by the page's compass, never by the rules'
// own judgement of a run.
export function headingTo(from: Point, to: Point): number {
  let best = 0;
  let bestScore = Number.NEGATIVE_INFINITY;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  headings.forEach(([hx, hz], index) => {
    const score = dx * hx + dz * hz;
    if (score > bestScore) {
      bestScore = score;
      best = index;
    }
  });
  return best;
}
