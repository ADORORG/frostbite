import {
  centreGap,
  centres,
  ringFloor,
  ringRadius,
  walkHalf,
  walks,
} from "../../rules/arena.ts";

// The arena's plan in the view's metres, from the rules' millimetres: three round rings at the corners of a triangle, the walkways
// between them with a fence across each, and the announcers' pit in the middle.

export const mm = 1 / 1_000;
export const ropeRadius = ringRadius * mm;
export const floorRadius = ringFloor * mm;
export const walkWidth = walkHalf * 2 * mm;
export const gap = centreGap * mm;
export const deck = 1;
export const ropeHeights = [0.42, 0.84, 1.26] as const;

export const ringCentres: readonly (readonly [number, number])[] = centres.map(
  ([x, z]) => [x * mm, z * mm],
);

export interface Walkway {
  readonly from: number;
  readonly to: number;
  // The unit direction from the first ring's centre to the second's, and the walkway's middle (where its fence stands).
  readonly ux: number;
  readonly uz: number;
  readonly mx: number;
  readonly mz: number;
}

export const walkways: readonly Walkway[] = walks.map(([from, to, ux, uz]) => {
  const [ax, az] = ringCentres[from] ?? [0, 0];
  const [bx, bz] = ringCentres[to] ?? [0, 0];
  return {
    from,
    mx: (ax + bx) / 2,
    mz: (az + bz) / 2,
    to,
    ux: ux * mm,
    uz: uz * mm,
  };
});

// The angles (in the floor plane, from +x toward +z) at which a ring's walkways leave it.
export function openings(ring: number): number[] {
  return walkways
    .filter(({ from, to }) => from === ring || to === ring)
    .map(({ from, ux, uz }) =>
      from === ring ? Math.atan2(uz, ux) : Math.atan2(-uz, -ux),
    );
}

// Half the angle a walkway's mouth takes out of a ring's ropes.
export const mouthHalf = Math.asin(walkWidth / 2 / ropeRadius) + 0.03;

// Each ring's name on its mat, and its colours.
export const ringLooks: readonly (readonly [string, string, string])[] = [
  ["MAINNET", "#3a1f5a", "#f2c74a"],
  ["TESTNET", "#0f4a5a", "#7ff0e0"],
  ["MEMPOOL", "#5a1f3e", "#ff7ab0"],
];
