import { type InstancedMesh, Object3D, Vector3 } from "three";

import type { Tone } from "../palette.ts";
import { deepSpace, hangingStars } from "./galaxy.ts";
import { growing, type Scalp } from "./roots.ts";
import {
  chance,
  type Curl,
  drawLocks,
  type Lock,
  ringlet,
  strandLook,
} from "./strands.ts";

// How much hair to draw: `amount` of the whole (0 to 1), and how finely.
export interface Plenty {
  readonly amount: number;
  readonly detail: number;
}

// A joint a bounce moves, and where it rests.
export interface Spring {
  readonly joint: Object3D;
  readonly rest: Vector3;
}

export const coils: readonly Curl[] = [
  { droop: 0.25, long: 0.05, turns: 4.6, wide: 0.0062 },
  { droop: 0.5, long: 0.058, turns: 5.2, wide: 0.0056 },
  { droop: 0.1, long: 0.044, turns: 4.2, wide: 0.0068 },
  { droop: 0.7, long: 0.064, turns: 5.6, wide: 0.006 },
];
export const loose: readonly Curl[] = [
  { droop: 0.3, long: 0.034, turns: 2.8, wide: 0.0098 },
  { droop: 0.5, long: 0.04, turns: 3.3, wide: 0.0104 },
  { droop: 0.15, long: 0.03, turns: 2.5, wide: 0.0092 },
  { droop: 0.7, long: 0.046, turns: 3.7, wide: 0.0106 },
];
export const laid: readonly Curl[] = [
  { droop: 0, long: 0.05, turns: 0.6, wide: 0.0016 },
  { droop: 0.05, long: 0.056, turns: 0.8, wide: 0.002 },
];

export const fineness = (detail: number): readonly [number, number, number] =>
  detail < 1
    ? [2, 14, 0.0026]
    : detail < 2
      ? [2, 22, 0.00135]
      : [3, 26, 0.0011];

export const shapes = (
  curls: readonly Curl[],
  detail: number,
  seed: number,
) => {
  const [strands, steps] = fineness(detail);
  return curls.map((curl, k) => ringlet(curl, strands, steps, seed + k * 17));
};

// A cloud of coils with a galaxy in it: an afro, or a puff. `keep` says where it may be (never over the face).
export function cloudOfCoils(
  joint: Object3D,
  radii: Vector3,
  count: number,
  size: number,
  tone: Tone,
  galaxy: { value: number },
  plenty: Plenty,
  seed: number,
  keep: (at: Vector3) => boolean,
): readonly InstancedMesh[] {
  const still = { value: new Vector3() };
  const look = strandLook(
    {
      galaxy,
      pull: still,
      spread: { value: radii },
      thick: fineness(plenty.detail)[2],
    },
    tone,
  );
  const locks: Lock[] = [];
  const at = new Vector3();
  const way = new Vector3();
  const want = Math.round(count * plenty.amount);
  for (let i = 0; locks.length < want && i < want * 6; i += 1) {
    const n = seed * 131 + i;
    // Evenly round the ball, most of them near its outside, a few standing free of it.
    const high = 1 - 2 * chance(n + 0.71);
    const turn = i * 2.39996 + chance(n) * 0.6;
    const flat = Math.sqrt(Math.max(0, 1 - high * high));
    way.set(Math.cos(turn) * flat, high, Math.sin(turn) * flat);
    const far = 0.62 + 0.33 * Math.sqrt(chance(n + 0.37));
    const swell =
      1 +
      0.05 * Math.sin(way.x * 7 + way.y * 4) +
      0.04 * Math.sin(way.z * 9 - way.y * 6);
    at.copy(way)
      .multiply(radii)
      .multiplyScalar(far * swell);
    // One that may not stand where it falls stands further in, if it may there.
    if (!keep(at) && !keep(at.multiplyScalar(0.74))) continue;
    const grow = way
      .clone()
      .add(
        new Vector3(
          chance(n + 5) - 0.5,
          chance(n + 6) - 0.4,
          chance(n + 7) - 0.5,
        ).multiplyScalar(0.95),
      )
      .normalize();
    locks.push({
      matrix: growing(
        at.clone(),
        grow,
        new Vector3(0, -1, 0),
        (chance(n + 8) - 0.5) * 2.4,
        size * (0.72 + 0.6 * chance(n + 9)),
      ),
      own: [
        0.25 + 0.75 * ((far - 0.62) / 0.33),
        chance(n + 11),
        chance(n + 12) ** 1.5,
        chance(n + 13),
      ],
    });
  }
  const drawn = drawLocks(shapes(coils, plenty.detail, seed), look, locks);
  joint.add(deepSpace(radii, tone, keep, galaxy), ...drawn);
  joint.add(
    hangingStars(
      radii,
      Math.round(110 * (0.4 + 0.6 * plenty.amount)),
      size * 0.02,
      keep,
      seed,
      tone,
    ),
  );
  return drawn;
}

// Coils from the roots nearest the hairline, falling round the face, so a cloud of hair begins at the skin and not behind it.
export function frame(
  head: Object3D,
  scalp: Scalp,
  tone: Tone,
  galaxy: { value: number },
  spread: Vector3,
  plenty: Plenty,
): void {
  const look = strandLook(
    {
      galaxy,
      pull: { value: new Vector3() },
      spread: { value: spread },
      thick: fineness(plenty.detail)[2],
    },
    tone,
  );
  const e = scalp.unit;
  const locks = scalp.roots.flatMap((root, i): Lock[] => {
    const front = root.at.z - scalp.centre.z > -e * 1.2;
    if (!front || root.deep < 0.75 || root.deep > 3.4) return [];
    if (chance(i * 1.7) > plenty.amount * 0.75) return [];
    // Up the middle, where the feathers stand, they lie close and sweep back.
    const parted = Math.abs(root.at.x - e * 0.5) < e * 1.2;
    const along = root.out
      .clone()
      .add(
        new Vector3(
          Math.sign(root.at.x) * (0.5 + 0.5 * chance(i + 1)),
          (chance(i + 2) - 0.35) * 0.9,
          (chance(i + 3) - 0.45) * 0.7 - (parted ? 1.1 : 0),
        ),
      )
      .normalize();
    const high = Math.max(0, root.at.y - scalp.centre.y) / e;
    return [1, 2].map((n) => ({
      matrix: growing(
        root.at.clone().addScaledVector(along, (n - 1) * e * 1.1),
        along,
        new Vector3(0, -1, 0),
        chance(i + n) * 5,
        (parted ? 0.72 : 0.8 + 0.25 * high) * (0.8 + 0.5 * chance(i + 4 + n)),
      ),
      own: [0.35 + n * 0.2, chance(i + 5), chance(i + 6), chance(i + 7)],
    }));
  });
  head.add(...drawLocks(shapes(coils, plenty.detail, 41), look, locks));
}
