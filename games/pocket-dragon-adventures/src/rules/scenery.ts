import { at, box, type Box, type Point } from "./geometry.ts";

// What stands about outside the halls and has no part in the quest, but is solid all the same: nobody walks through a tree. The view draws
// each of these where it is here, so what is seen and what is bumped into are one thing.

// The savanna: the cliff the Fire Run comes out of, the boulders at its foot (each with its half-width) and the trees near enough to reach.
export const cliffs: readonly Box[] = [
  box(-62_700, -50_000, -61_000, -42_100),
  box(-62_700, -37_900, -61_000, -30_000),
];
export const boulders: readonly {
  readonly at: Point;
  readonly half: number;
}[] = [
  { at: at(-64_200, -34_300), half: 1_250 },
  { at: at(-65_900, -35_400), half: 750 },
  { at: at(-63_700, -31_300), half: 1_100 },
  { at: at(-64_000, -45_800), half: 1_150 },
  { at: at(-65_700, -44_900), half: 650 },
  { at: at(-63_900, -48_700), half: 900 },
];
export const savannaTrees: readonly Point[] = [
  at(-66_500, -48_300),
  at(-70_500, -31_300),
];
export const trunk = 330;

// The sky garden is round and the floor plan is square: its four corners are the parapet.
const corner = (x: number, z: number): readonly Box[] => {
  const [far, near, middle] = [8_000, 6_800, 5_500];
  const side = (from: number, to: number, way: number): [number, number] =>
    way > 0 ? [from, to] : [-to, -from];
  const [ax0, ax1] = side(near, far, x);
  const [az0, az1] = side(middle, far, z);
  const [bx0, bx1] = side(middle, far, x);
  const [bz0, bz1] = side(near, far, z);
  return [
    box(ax0, 200_000 + az0, ax1, 200_000 + az1),
    box(bx0, 200_000 + bz0, bx1, 200_000 + bz1),
  ];
};
export const parapet: readonly Box[] = [
  ...corner(1, 1),
  ...corner(1, -1),
  ...corner(-1, 1),
  ...corner(-1, -1),
];

// Defu's Lair: the foot of her walls to either side of the gate, and the fuel tanks round the engine floor.
export const lairWalls: readonly Box[] = [
  box(-18_000, -338_000, -1_900, -336_900),
  box(1_900, -338_000, 18_000, -336_900),
];
export const tanks: readonly Point[] = [-14_600, 14_600].flatMap((x) =>
  [-269_000, -262_500, -256_000].map((z) => at(x, z)),
);
export const tankSize = 1_300;
