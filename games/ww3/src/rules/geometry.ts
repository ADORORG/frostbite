import { clampToArena } from "./arena.ts";

// Direction 0 is +x (screen right), and they turn counter-clockwise as seen from above the hard camera: 2 is -z (away from the camera), 4
// is -x, 6 is +z. Each step vector is a thousandth-scaled unit vector in whole numbers, so nothing here needs a sine.
export const steps: readonly (readonly [number, number])[] = [
  [1_000, 0],
  [707, -707],
  [0, -1_000],
  [-707, -707],
  [-1_000, 0],
  [-707, 707],
  [0, 1_000],
  [707, 707],
];

export function step(direction: number): readonly [number, number] {
  return steps[((direction % 8) + 8) % 8] ?? [0, 0];
}

// The whole-number square root (the largest r with r*r <= n), by Newton's method on integers.
export function isqrt(n: number): number {
  if (n <= 0) return 0;
  let x = n;
  let y = Math.floor((x + 1) / 2);
  while (y < x) {
    x = y;
    y = Math.floor((x + Math.floor(n / x)) / 2);
  }
  return x;
}

export const distanceSquared = (
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);

export const within = (
  ax: number,
  az: number,
  bx: number,
  bz: number,
  reach: number,
): boolean => distanceSquared(ax, az, bx, bz) <= reach * reach;

// The nearest of the eight directions from one point toward another (an offset of nothing faces direction 0). tan 22.5° is about
// 1000/2414: an offset whose slope is under that from one axis lies along that axis, and anything between is a diagonal.
export function toward(dx: number, dz: number): number {
  const ax = Math.abs(dx);
  const az = Math.abs(dz);
  if (az * 2_414 < ax * 1_000 || (ax === 0 && az === 0)) return dx >= 0 ? 0 : 4;
  if (ax * 2_414 < az * 1_000) return dz < 0 ? 2 : 6;
  return diagonal(dx, dz);
}

function diagonal(dx: number, dz: number): number {
  if (dx >= 0) return dz < 0 ? 1 : 7;
  return dz < 0 ? 3 : 5;
}

// How far apart two directions are, 0 (the same) to 4 (opposite).
export function turnBetween(a: number, b: number): number {
  const turn = (((a - b) % 8) + 8) % 8;
  return turn > 4 ? 8 - turn : turn;
}

// Moves a point `distance` along a direction, scaled from the step vector, and keeps it where a wrestler can stand.
export function moved(
  x: number,
  z: number,
  direction: number,
  distance: number,
): readonly [number, number] {
  const [sx, sz] = step(direction);
  return clampToArena(
    x + Math.trunc((sx * distance) / 1_000),
    z + Math.trunc((sz * distance) / 1_000),
  );
}
