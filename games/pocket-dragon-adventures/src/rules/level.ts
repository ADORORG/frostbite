import { at, box, type Box, type Point } from "./geometry.ts";

// The Forgotten Depths, laid out on the floor plan in millimetres. Every room and corridor is a box of floor; where two meet they overlap
// by a metre so the dragon can pass. North from the Beam Hall where the dragon arrives lies the Crossing, its four braziers cold; west
// runs the Rune Gallery to the chamber of the violet egg; east, past a curtain of vines, the Overgrown Crypt and its sanctum hold the cyan
// egg; north, behind the shrine gate, the Shrine of Neon Eggs. When the Heart Egg is taken a wall in the shrine falls open onto the Fire
// Run, which leads west and out into the evening.
export const roomIds = [
  "beamHall",
  "hallNeck",
  "crossing",
  "gallery",
  "westChamber",
  "cryptHall",
  "crypt",
  "cryptNorth",
  "cryptSouth",
  "sanctum",
  "shrineNeck",
  "shrine",
  "fireRun",
  "outside",
  "beamNook",
  "cryptNook",
  "shrineNook",
] as const;
export type RoomId = (typeof roomIds)[number];

export const rooms: Readonly<Record<RoomId, Box>> = {
  beamHall: box(-4_000, -8_000, 4_000, 8_000),
  hallNeck: box(-1_800, -14_000, 1_800, -7_000),
  crossing: box(-6_000, -26_000, 6_000, -13_000),
  gallery: box(-34_000, -22_000, -5_000, -18_000),
  westChamber: box(-40_500, -24_500, -33_000, -15_500),
  cryptHall: box(5_000, -22_000, 14_500, -18_000),
  crypt: box(13_500, -28_500, 30_500, -11_500),
  cryptNorth: box(19_500, -31_500, 24_000, -27_500),
  cryptSouth: box(19_500, -12_500, 24_000, -8_500),
  sanctum: box(29_500, -23_500, 37_500, -16_500),
  shrineNeck: box(-2_000, -34_500, 2_000, -25_000),
  shrine: box(-7_000, -46_500, 7_000, -33_500),
  fireRun: box(-62_000, -41_500, -6_000, -38_500),
  outside: box(-82_000, -50_000, -61_000, -30_000),
  // Three nooks behind cracked walls: off the Beam Hall's west side, off the crypt's south side, and off the shrine's east side.
  beamNook: box(-7_000, 2_600, -3_000, 5_400),
  cryptNook: box(14_000, -12_500, 17_500, -9_000),
  shrineNook: box(6_000, -40_000, 10_000, -36_500),
};

// Where the dragon arrives, in the beam of light at the south end of the Beam Hall, facing north.
export const spawn: Point = at(0, 6_000);

// Pillars and stones nothing walks through.
export const pillars: readonly Box[] = [
  ...[-6_000, -2_000, 2_000, 6_000].flatMap((z) => [
    box(-3_600, z - 400, -2_800, z + 400),
    box(2_800, z - 400, 3_600, z + 400),
  ]),
  box(-4_800, -42_800, -4_000, -42_000),
  box(4_000, -42_800, 4_800, -42_000),
  box(-4_800, -37_800, -4_000, -37_000),
  box(4_000, -37_800, 4_800, -37_000),
];

// The braziers: four round the Crossing (they light the way to the shrine), three in the crypt (they lift the sanctum's portcullis).
export const braziers: readonly Point[] = [
  at(-3_500, -16_500),
  at(3_500, -16_500),
  at(-3_500, -23_500),
  at(3_500, -23_500),
  at(16_500, -15_000),
  at(27_000, -15_000),
  at(21_750, -25_000),
];
export const crossingBraziers = 0b0001111;
export const cryptBraziers = 0b1110000;
export const brazierSize = 350;

// The vine curtains: across the crypt's corridor, and across the doors of the crypt's two side alcoves.
export const vines: readonly Box[] = [
  box(9_300, -22_000, 9_700, -18_000),
  box(19_500, -28_100, 24_000, -27_700),
  box(19_500, -12_300, 24_000, -11_900),
];
export const allVines = 0b111;

// The rune traps on the Rune Gallery's north wall: each throws a beam across the gallery at its own x.
export const traps: readonly number[] = [
  -10_000, -13_500, -17_000, -20_500, -24_000, -27_500,
];
export const allTraps = 0b111111;
// Where a trap's rune sits, for fire to reach it.
export const trapAt = (x: number): Point => at(x, -21_700);

// The rune stones to read: in the middle of the Crossing, in the violet egg's chamber, and in the crypt's sanctum.
export const runeStones: readonly Point[] = [
  at(0, -20_000),
  at(-37_000, -23_200),
  at(35_000, -22_200),
];
export const allRunes = 0b111;
export const runeSize = 300;

// The eggs: the violet egg on its pedestal, the cyan egg in the sanctum's nest, and the Heart Egg in the shrine.
export const eggs: readonly Point[] = [
  at(-37_500, -20_000),
  at(34_500, -20_000),
  at(0, -43_000),
];
export const allEggs = 0b111;
export const pedestalSize = 350;
// The shrine's nest, on its steps under the rune arch: solid, reached into from its foot.
export const nestSize = 1_300;
// The steps go on up behind it to the wall.
export const nestBack: Box = box(-1_100, -47_500, 1_100, -44_000);

// The gates: the sanctum's portcullis (up once the crypt's braziers burn), the shrine gate (open once the Crossing is lit, the runes are
// read and the two wandering eggs are found; shut again by the collapse), the wall in the shrine that falls open onto the Fire Run, and
// the rubble that seals the way back once the dragon is out.
export const portcullis = box(29_400, -23_500, 30_300, -16_500);
export const shrineGate = box(-2_000, -26_400, 2_000, -25_600);
export const fireRunWall = box(-7_600, -41_500, -6_300, -38_500);
export const exitRubble = box(-60_600, -41_500, -59_800, -38_500);
// Once the dragon is past this, it is out of the Depths.
export const exitLine = -61_000;

// The crystal shards, twenty-four, scattered through every room.
export const shards: readonly Point[] = [
  at(0, 2_000),
  at(-2_000, -3_000),
  at(2_000, -5_000),
  at(-4_500, -15_000),
  at(4_500, -15_000),
  at(-4_500, -25_000),
  at(4_500, -25_000),
  at(-8_000, -19_000),
  at(-15_000, -21_000),
  at(-22_000, -19_000),
  at(-29_000, -21_000),
  at(-35_000, -17_000),
  at(-39_000, -23_500),
  at(7_500, -20_000),
  at(12_000, -19_000),
  at(16_000, -26_000),
  at(28_000, -26_000),
  at(22_000, -10_000),
  at(15_000, -20_000),
  at(36_000, -18_000),
  at(-5_500, -36_000),
  at(5_500, -36_000),
  at(-30_000, -40_000),
  at(-50_000, -40_000),
];

// The potions to find: one in the violet egg's chamber, one in the crypt's north alcove behind the vines, and three down the Fire Run
// (at its start, its middle and near its end) for the escape.
export const potions: readonly Point[] = [
  at(-39_500, -16_800),
  at(21_750, -30_000),
  at(-13_900, -39_200),
  at(-37_500, -40_800),
  at(-56_500, -39_500),
];
export const allPotions = 0b11111;
// The two in the Depths themselves, before the escape.
export const depthsPotions = 0b00011;

// The Fire Run: dragon-head statues breathing fire across the corridor at each of these x, blades swinging across it at these, and
// cracks of molten floor between these x (from the moment the collapse begins).
export const jets: readonly number[] = [
  -20_000, -25_000, -30_000, -35_000, -40_000, -45_000, -50_000, -55_000,
];
export const blades: readonly number[] = [-27_500, -42_500, -52_500];
export const cracks: readonly (readonly [number, number])[] = [
  [-18_300, -17_100],
  [-33_300, -32_100],
  [-48_300, -47_100],
];
// Where the floor falls away: as the Heart Egg is taken, right across the shrine and across the head of the Fire Run; as the cyan egg is
// lifted, across the sanctum and beyond its gate.
export const pits: readonly Box[] = [
  box(-3_700, -46_500, -2_400, -33_500),
  box(-12_900, -41_500, -8_300, -38_500),
  box(31_200, -23_500, 32_300, -16_500),
  box(24_400, -23_400, 28_300, -16_600),
];
// The Fire Run's middle line, north to south, and its half-width.
export const runMiddle = -40_000;
export const runHalf = 1_500;

// The incubator outside, where the three eggs hatch.
export const incubator: Point = at(-71_000, -40_000);
// Its drum, and the glass tubes that stand out to either side of it.
export const incubatorBody: Box = box(-72_150, -41_450, -69_850, -38_550);

// Plasma: little motes of light laid in trails along the way (down the Beam Hall, round the Crossing, along the Rune Gallery and the
// crypt, round the shrine, down the Fire Run and out), so following the way fills the dragon with it. Rings are eight points round a
// middle, worked in whole numbers (seven hundred and seven thousandths for the diagonals).
function trail(from: Point, to: Point, count: number): Point[] {
  return Array.from({ length: count }, (_, i) =>
    at(
      from.x + Math.trunc(((to.x - from.x) * i) / (count - 1)),
      from.z + Math.trunc(((to.z - from.z) * i) / (count - 1)),
    ),
  );
}

function ring(centre: Point, radius: number): Point[] {
  const d = Math.trunc((radius * 707) / 1000);
  const steps: readonly (readonly [number, number])[] = [
    [radius, 0],
    [d, d],
    [0, radius],
    [-d, d],
    [-radius, 0],
    [-d, -d],
    [0, -radius],
    [d, -d],
  ];
  return steps.map(([x, z]) => at(centre.x + x, centre.z + z));
}

// The Crossing's ring of plasma comes third, after the Beam Hall's trail and the neck's.
export const crossingRing: readonly number[] = [12, 13, 14, 15, 16, 17, 18, 19];

export const plasmaMotes: readonly Point[] = [
  ...trail(at(0, 4_200), at(0, -6_000), 8),
  ...trail(at(0, -8_000), at(0, -12_500), 4),
  ...ring(at(0, -19_500), 2_600),
  ...trail(at(-7_500, -20_000), at(-31_500, -20_000), 13),
  ...ring(at(-37_000, -20_000), 2_000),
  ...trail(at(6_500, -20_000), at(12_500, -20_000), 4),
  ...trail(at(15_500, -14_500), at(28_000, -14_500), 6),
  ...trail(at(28_000, -25_500), at(15_500, -25_500), 6),
  ...trail(at(30_800, -20_000), at(33_200, -20_000), 4),
  ...trail(at(0, -27_600), at(0, -33_000), 4),
  ...ring(at(0, -39_200), 2_200),
  ...trail(at(-9_000, -40_000), at(-57_000, -40_000), 17),
  ...trail(at(-63_000, -40_000), at(-69_000, -40_000), 4),
];
