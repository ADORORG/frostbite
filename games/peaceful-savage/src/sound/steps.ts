import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

import { type Point, zoneAt } from "../rules/geometry.ts";
import { crackle, dice, hiss, rattle, bubbles } from "./grains.ts";

// What is underfoot, heard. Every floor of the house is made of something, and answers a shoe in its own way: the flagstones of the hall
// and the porch click under a heel, the kitchen's polished floor is brighter, the boards of the office are hollow, the children's cork and
// their parents' carpet hardly speak; out in the meadow the grass brushes by, and the pond slaps and trickles. Three of each, so no two
// steps in a row are the same.
export type Ground =
  "boards" | "carpet" | "cork" | "grass" | "stone" | "tile" | "water";

const stone = (seed: number): Effect => {
  const roll = dice(seed);
  const at = 150 + 40 * roll();
  return [
    tone("sine", at, at * 0.45, 0.05, 0.17),
    tone("triangle", at * 5.2, at * 2.4, 0.014, 0.075),
    tone("noise", 0, 0, 0.011, 0.055),
    // The sole coming down after the heel.
    tone("sine", at * 0.8, at * 0.4, 0.04, 0.08, 0.065),
    ...hiss(roll, { at: 0.06, fall: 0.9, gain: 0.018, long: 0.05 }, 3),
  ];
};
const tile = (seed: number): Effect => {
  const roll = dice(seed);
  const at = 210 + 50 * roll();
  return [
    tone("sine", at, at * 0.5, 0.04, 0.13),
    tone("triangle", at * 7, at * 5, 0.01, 0.07),
    tone("sine", at * 9.1, at * 9, 0.03, 0.02),
    tone("noise", 0, 0, 0.008, 0.05),
    tone("triangle", at * 5, at * 3, 0.01, 0.035, 0.06),
  ];
};
const boards = (seed: number): Effect => {
  const roll = dice(seed);
  const at = 96 + 26 * roll();
  return [
    // The hollow under the floor, and now and then a board that gives.
    tone("sine", at, at * 0.72, 0.11, 0.24),
    tone("triangle", at * 2.7, at * 1.9, 0.05, 0.09),
    tone("noise", 0, 0, 0.01, 0.05),
    tone("sine", at * 1.1, at * 0.8, 0.07, 0.09, 0.07),
    ...(roll() > 0.45
      ? [
          tone("sawtooth", 310, 372, 0.05, 0.008, 0.05),
          tone("sawtooth", 395, 342, 0.06, 0.007, 0.1),
        ]
      : []),
  ];
};
const cork = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    tone("sine", 112 + 20 * roll(), 56, 0.07, 0.17),
    ...hiss(roll, { at: 0, fall: 0.8, gain: 0.014, long: 0.06 }, 3),
  ];
};
const carpet = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    tone("sine", 88 + 14 * roll(), 46, 0.08, 0.13),
    ...hiss(roll, { at: 0, fall: 0.7, gain: 0.02, long: 0.12, rise: 0.3 }, 6),
  ];
};
const grass = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    tone("sine", 100 + 14 * roll(), 48, 0.08, 0.13),
    ...hiss(roll, { at: 0, fall: 0.7, gain: 0.03, long: 0.18, rise: 0.35 }, 9),
    ...crackle(roll, { at: 0.01, gain: 0.026, long: 0.12 }, 5),
  ];
};
const water = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    tone("sine", 210 + 60 * roll(), 470, 0.09, 0.16, 0.008),
    tone("noise", 0, 0, 0.028, 0.08),
    ...hiss(roll, { at: 0.01, fall: 0.85, gain: 0.04, long: 0.2 }, 7),
    ...bubbles(roll, { at: 0.02, gain: 0.12, long: 0.28 }, 360, 1_900, 12),
  ];
};

export const steps = {
  boardsA: boards(1),
  boardsB: boards(2),
  boardsC: boards(5),
  carpetA: carpet(4),
  carpetB: carpet(6),
  carpetC: carpet(7),
  corkA: cork(8),
  corkB: cork(9),
  corkC: cork(10),
  grassA: grass(11),
  grassB: grass(12),
  grassC: grass(13),
  stoneA: stone(14),
  stoneB: stone(15),
  stoneC: stone(16),
  tileA: tile(17),
  tileB: tile(18),
  tileC: tile(19),
  waterA: water(20),
  waterB: water(21),
  waterC: water(22),
  // Coming down from a jump.
  land: [
    tone("sine", 128, 44, 0.12, 0.28),
    tone("noise", 0, 0, 0.02, 0.08),
    ...rattle(dice(23), { at: 0.01, gain: 0.04, long: 0.08 }, 700, 1_900, 5),
  ],
} as const satisfies Record<string, Effect>;
type StepName = keyof typeof steps;

const turns: Readonly<Record<Ground, readonly StepName[]>> = {
  boards: ["boardsA", "boardsC", "boardsB"],
  carpet: ["carpetA", "carpetC", "carpetB"],
  cork: ["corkA", "corkC", "corkB"],
  grass: ["grassA", "grassC", "grassB"],
  stone: ["stoneA", "stoneC", "stoneB"],
  tile: ["tileA", "tileC", "tileB"],
  water: ["waterA", "waterC", "waterB"],
};
export const stepOn = (ground: Ground, count: number): StepName =>
  turns[ground][count % 3] ?? "stoneA";

// Where the ground changes out of doors: the porch and its steps, the road, and the water of the pond.
export interface Outside {
  readonly paved: (x: number, z: number) => boolean;
  readonly wet: (x: number, z: number) => boolean;
}

export function groundUnder(at: Point, outside: Outside): Ground {
  if (at.z < 0) {
    const [x, z] = [at.x / 1000, at.z / 1000];
    if (outside.wet(x, z)) return "water";
    return outside.paved(x, z) ? "stone" : "grass";
  }
  switch (zoneAt(at)) {
    case "kids":
      return "cork";
    case "kitchen":
      return "tile";
    case "office":
      return "boards";
    case "parents":
      return "carpet";
    default:
      return "stone";
  }
}
