import { at, box, type Box, type Point } from "./geometry.ts";

// The two places apart from the Forgotten Depths, each laid out on the same floor plan but far from everything else, so nothing in one ever
// reaches the other: the sky garden, a ruined rooftop under the stars that the flute opens a way up to, and the hall of Defu's Lair.

// The sky garden: the hole in its floor the vines go down through, a great tree, and what grows there to be picked up.
export const loft: Box = box(-8_000, 192_000, 8_000, 208_000);
export const loftHole: Point = at(0, 205_400);
export const loftTop: Point = at(0, 203_200);
export const loftTree: Point = at(0, 194_600);
export const holeSize = 950;
export const treeSize = 1_250;
// Where the ceiling of the Crossing comes down and the vines hang to.
export const vaultSpot: Point = at(0, -15_300);

// The gifts of the sky garden: another life; star fire (the dragon's fire burns twice as hot for good); three potions; a well of plasma;
// and a chest of $DUN.
export const giftSize = 420;
export type Gift = "life" | "star" | "potion" | "plasma" | "chest";
export const gifts: readonly { readonly kind: Gift; readonly where: Point }[] =
  [
    { kind: "life", where: at(0, 197_600) },
    { kind: "star", where: at(-5_200, 198_200) },
    { kind: "potion", where: at(5_200, 198_200) },
    { kind: "potion", where: at(6_000, 203_400) },
    { kind: "potion", where: at(-6_000, 203_400) },
    { kind: "plasma", where: at(-4_400, 194_600) },
    { kind: "chest", where: at(4_400, 194_600) },
  ];

// The savanna again: once the eggs have hatched, where the trail of Defu's ship leads off it.
export const trailEnd: Point = at(-80_200, -44_000);

// The second quest, in three places. Outside Defu's Lair, by night: the way in, the riddle stone, the four lamps (cloud, star, sun, moon),
// and her door.
export const grounds: Box = box(-18_000, -338_000, 18_000, -302_000);
export const groundsIn: Point = at(0, -304_200);
export const riddleStone: Point = at(0, -317_500);
export const lamps: readonly Point[] = [
  at(-11_000, -321_000),
  at(-5_200, -327_500),
  at(5_200, -327_500),
  at(11_000, -321_000),
];
export const lampSize = 420;
export const lairGate: Point = at(0, -337_600);
export const groundRocks: readonly Box[] = [
  box(-15_500, -313_500, -12_500, -310_500),
  box(12_300, -312_800, 15_300, -309_600),
  box(-16_800, -331_500, -13_600, -328_200),
  box(13_800, -332_000, 16_800, -328_800),
];
// Where her guards come down: three ghost dragons, three acid dragons and five bananas.
export const guardPosts: readonly Point[] = [
  at(-6_000, -314_000),
  at(6_000, -314_000),
  at(0, -324_500),
  at(-10_500, -330_500),
  at(10_500, -330_500),
  at(0, -332_500),
  at(-3_000, -311_500),
  at(3_000, -311_500),
  at(-8_000, -319_000),
  at(8_000, -319_000),
  at(1_500, -320_800),
];

// Inside, the Lair is one great round tower of three floors, thirty-four metres across, with the rocket standing in a shaft through the
// middle of all three. Each floor is laid out here on ground of its own, the rocket at its centre; the view stacks them up. The way up is
// a lift on each: at the back of the first floor, at the front of the second.
const floorHalf = 17_000;
const floorMiddles = [-260_000, -215_000, -170_000] as const;
export const [floorOne, floorTwo, floorThree]: readonly [Box, Box, Box] = [
  box(-floorHalf, -260_000 - floorHalf, floorHalf, -260_000 + floorHalf),
  box(-floorHalf, -215_000 - floorHalf, floorHalf, -215_000 + floorHalf),
  box(-floorHalf, -170_000 - floorHalf, floorHalf, -170_000 + floorHalf),
];
export const floorsOf: readonly Box[] = [floorOne, floorTwo, floorThree];
export const shafts: readonly Point[] = floorMiddles.map((z) => at(0, z));
export const shaftSize = 3_950;
export const lifts: readonly Point[] = [at(0, -274_400), at(0, -200_600)];

// The engine floor: the way in, the tablet, its three answer stones before the foot of the rocket, and the lift.
export const hallIn: Point = at(0, -244_800);
export const tablet: Point = at(0, -249_200);
export const answerStones: readonly Point[] = [
  at(-7_600, -254_800),
  at(0, -253_500),
  at(7_600, -254_800),
];
export const stoneSize = 480;

// The loading floor: where the lift comes up, the three pumps that push the eggs up into the rocket, and who minds them.
export const loadingIn: Point = at(0, -228_400);
export const pumps: readonly Point[] = [
  at(-12_300, -221_500),
  at(12_300, -217_000),
  at(-11_000, -205_500),
];
export const pumpSize = 1_150;
export const allPumps = 0b111;
// Its coloured stones, once the pumps are stopped: where they come up, the three sockets they are to be pushed into, and the floor they may
// be pushed about on.
export const stoneStarts: readonly Point[] = [
  at(6_500, -211_900),
  at(9_700, -212_900),
  at(12_900, -211_700),
];
export const sockets: readonly Point[] = [
  at(5_000, -206_300),
  at(8_600, -206_300),
  at(12_200, -206_300),
];
// Where the dragon stands back to see them hatch.
export const lookOn: Point = at(8_600, -209_300);
export const stoneFloor = box(900, -213_600, 14_300, -203_700);
export const crewPosts: readonly Point[] = [
  at(-9_000, -214_000),
  at(9_000, -211_500),
  at(9_500, -224_000),
  at(-7_500, -207_000),
  at(5_000, -203_500),
  at(-4_500, -203_500),
  at(7_000, -207_500),
];

// The top floor: where the lift comes up, the nose of the rocket, the balcony Defu stands on, and the three power cores that hold up the
// rocket's shield.
export const lairDoor: Point = at(0, -156_600);
export const rocket: Point = at(0, -170_000);
export const rocketSize = shaftSize;
export const balcony: Point = at(-10_200, -181_600);
export const balconySize = 1_900;
// Where she stands on it, and so where her eyes' beams and her stamp's ring start from.
export const defuAt: Point = at(-10_000, -180_600);
export const cores: readonly Point[] = [
  at(-12_400, -162_000),
  at(12_600, -163_500),
  at(11_200, -181_000),
];
export const allCores = 0b111;
export const coreSize = 520;
// What lies about the top floor for a dragon in need: two potions, then two clusters of plasma.
export const lairFinds: readonly Point[] = [
  at(-15_000, -156_500),
  at(15_000, -173_500),
  at(15_000, -156_500),
  at(-15_000, -170_500),
];
