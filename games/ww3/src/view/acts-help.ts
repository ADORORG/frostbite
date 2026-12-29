import { step } from "../rules/geometry.ts";
import { kindNames } from "../rules/kinds.ts";
import type { Act } from "./body/animate.ts";

// What `acts.ts` shares: what a wrestler shown is (an act, where, facing which way, how high), and small helpers for timing and units.

export interface Shown {
  readonly act: Act;
  readonly x: number;
  readonly z: number;
  readonly face: number;
  readonly lift: number;
  // A turn on top of the facing (radians), for a dance's spins.
  readonly turn?: number;
}

// The angle (about y, radians) a body faces for one of the rules' eight directions; the body's own front is +z.
export function yawOf(direction: number): number {
  const [sx, sz] = step(direction);
  return Math.atan2(sx, sz);
}

export const ease = (t: number): number => t * t * (3 - 2 * t);
export const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));

export const nameOf = (kind: number): string => kindNames[kind] ?? "";
export const metres = (mm: number): number => mm / 1_000;
