import {
  balcony,
  balconySize,
  cores,
  rocket,
  shaftSize,
} from "./rules/places.ts";
import { at, type Point } from "./rules/geometry.ts";

// The ancient dragon as something that can be ridden, after the end: where it is, the way it faces, and how it gets about the top floor with
// the little one on its brow telling it where to go. It is very big: it takes time to turn, more to get going, and it keeps its shoulders
// off the walls, the rocket's rail, the balcony and the cores. None of it is recorded; it is worked out tick by tick all the same.
export interface Stead {
  // The middle of it (millimetres), the way it faces (radians, from south round to the east), how fast it goes (millimetres a tick), how fast
  // it is turning (radians a tick), and how many times it has set a foot down.
  readonly x: number;
  readonly z: number;
  readonly face: number;
  readonly pace: number;
  readonly spin: number;
  readonly falls: number;
  // How far it has gone since the last of them.
  readonly gone: number;
}

export const elderAt: Point = at(-7_500, -164_500);
export const elderFaces = 0.62;
export const seated: Stead = {
  ...elderAt,
  face: elderFaces,
  falls: 0,
  gone: 0,
  pace: 0,
  spin: 0,
};

// A place so far ahead of it, and so far to its left.
export const aheadOf = (
  { face, x, z }: Pick<Stead, "face" | "x" | "z">,
  far: number,
  aside = 0,
): Point =>
  at(
    Math.round(x + Math.sin(face) * far + Math.cos(face) * aside),
    Math.round(z + Math.cos(face) * far - Math.sin(face) * aside),
  );

// The heading of one of the sixteen ways to walk (0 north, round clockwise), as it faces.
export const headingOf = (way: number): number => Math.PI - (way * Math.PI) / 8;
const wrapped = (angle: number): number =>
  Math.atan2(Math.sin(angle), Math.cos(angle));

const walk = 72;
const run = 128;
const spinMost = 0.034;
const stride = 1_150;
const hall = 11_900;
const round = 2_900;
const posts = [
  { size: shaftSize + round, where: rocket },
  { size: balconySize + round, where: balcony },
  ...cores.map((where) => ({ size: 520 + round - 700, where })),
];

// Off the walls, and off everything that stands on the floor.
function kept(x: number, z: number): Point {
  let to = { x, z };
  for (let pass = 0; pass < 2; pass += 1) {
    for (const { size, where } of posts) {
      const [dx, dz] = [to.x - where.x, to.z - where.z];
      const far = Math.hypot(dx, dz);
      if (far >= size) continue;
      const out = far < 1 ? { x: 1, z: 0 } : { x: dx / far, z: dz / far };
      to = { x: where.x + out.x * size, z: where.z + out.z * size };
    }
    const [dx, dz] = [to.x - rocket.x, to.z - rocket.z];
    const far = Math.hypot(dx, dz);
    if (far > hall)
      to = {
        x: rocket.x + (dx / far) * hall,
        z: rocket.z + (dz / far) * hall,
      };
  }
  return at(Math.round(to.x), Math.round(to.z));
}

// One tick of it: told which way (one of the sixteen, or -1 to stand still), and whether to hurry.
export function stepOn(now: Stead, way: number, fast: boolean): Stead {
  const off = way < 0 ? 0 : wrapped(headingOf(way) - now.face);
  const spin =
    now.spin +
    (Math.max(-spinMost, Math.min(spinMost, off * 0.09)) - now.spin) * 0.12;
  // It does not go far till it is nearly facing the way it is to go.
  const lined = Math.max(0, Math.cos(off));
  const want = way < 0 ? 0 : (fast ? run : walk) * lined * lined;
  const pace = now.pace + (want - now.pace) * 0.07;
  const face = wrapped(
    now.face + (way < 0 && Math.abs(spin) < 1e-4 ? 0 : spin),
  );
  const { x, z } = kept(
    now.x + Math.sin(face) * pace,
    now.z + Math.cos(face) * pace,
  );
  const gone =
    now.gone + Math.hypot(x - now.x, z - now.z) + Math.abs(spin) * 1_600;
  const fell = gone >= stride;
  return {
    face,
    falls: now.falls + (fell ? 1 : 0),
    gone: fell ? gone - stride : gone,
    pace,
    spin,
    x,
    z,
  };
}

// What of it is in the way as it sits: its body, its paws, its tail lying round (ahead of its middle, to its left, how big).
const lumps: readonly (readonly [number, number, number, boolean])[] = [
  [-900, 0, 2_300, false],
  [1_000, 1_250, 900, false],
  [1_000, -1_250, 900, false],
  [-3_700, 900, 900, true],
  [-3_600, 2_900, 700, true],
  [-1_600, 3_950, 500, true],
];

// Where somebody on the floor is once out of its way.
export function clearOf(
  { airborne, x, z }: Point & { readonly airborne: number },
  stead: Stead,
): Point {
  let to = { x, z };
  for (const [ahead, aside, size, tail] of lumps) {
    // Its tail can be hopped over.
    if (tail && airborne > 0) continue;
    const where = aheadOf(stead, ahead, aside);
    const [dx, dz] = [to.x - where.x, to.z - where.z];
    const far = Math.hypot(dx, dz);
    if (far >= size) continue;
    const out = far < 1 ? { x: 0, z: 1 } : { x: dx / far, z: dz / far };
    to = {
      x: Math.round(where.x + out.x * size),
      z: Math.round(where.z + out.z * size),
    };
  }
  return at(to.x, to.z);
}
