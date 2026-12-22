import {
  allRunes,
  braziers,
  brazierSize,
  crossingBraziers,
  cryptBraziers,
  eggs,
  exitRubble,
  fireRunWall,
  incubatorBody,
  nestBack,
  nestSize,
  pedestalSize,
  pillars,
  portcullis,
  type RoomId,
  roomIds,
  rooms,
  runeSize,
  runeStones,
  shrineGate,
  vines,
} from "./level.ts";
import { gateOpensAt } from "./constants.ts";
import { box, type Box, inside, type Point, touches } from "./geometry.ts";
import {
  answerStones,
  balcony,
  balconySize,
  coreSize,
  cores,
  floorsOf,
  gifts,
  giftSize,
  groundRocks,
  grounds,
  holeSize,
  lampSize,
  lamps,
  loft,
  loftHole,
  loftTree,
  pumpSize,
  pumps,
  riddleStone,
  shaftSize,
  shafts,
  stoneSize,
  tablet,
  treeSize,
} from "./places.ts";
import { satchelSize, satchelSpot } from "./satchel.ts";
import {
  boulders,
  cliffs,
  lairWalls,
  parapet,
  savannaTrees,
  tanks,
  tankSize,
  trunk,
} from "./scenery.ts";
import { wallsStanding } from "./secrets.ts";
import { gateShut } from "./snare.ts";
import { has } from "./state.ts";
import type { PlayState } from "./types.ts";

// What stands in the dragon's way as the story goes: the gates, the vines not yet burnt, and the rubble of the collapse.

// The sanctum's portcullis rises once the crypt's three braziers burn, and stays up until its snare brings it down (see `snare.ts`).
export const cryptLit = (state: PlayState): boolean =>
  (state.lit & cryptBraziers) === cryptBraziers;
export const sanctumOpen = (state: PlayState): boolean =>
  cryptLit(state) && !gateShut(state);

// Whether the shrine's three conditions are met: the Crossing lit, the runes read, and the two wandering eggs found.
export const shrineReady = (state: PlayState): boolean =>
  (state.lit & crossingBraziers) === crossingBraziers &&
  state.read === allRunes &&
  has(state.eggs, 0) &&
  has(state.eggs, 1);

// The shrine gate stands open once its seal has burned open (the sixth of the Depths' moments, past its opening), while the dragon
// explores with the shrine ready; the collapse brings it down again.
export const sealMoment = 5;
export const shrineOpen = (state: PlayState): boolean =>
  state.phase === "explore" &&
  shrineReady(state) &&
  has(state.played, sealMoment) &&
  !(state.moment === sealMoment && state.tick - state.momentAt < gateOpensAt);

const around = (point: Point, half: number): Box =>
  box(point.x - half, point.z - half, point.x + half, point.z + half);

// The things that are always solid: pillars, braziers, rune stones, the two pedestals, the shrine's nest and the steps behind it, the incubator, and
// what stands about on the savanna.
export const fixedSolids: readonly Box[] = [
  ...pillars,
  ...braziers.map((point) => around(point, brazierSize)),
  ...runeStones.map((point) => around(point, runeSize)),
  ...eggs.slice(0, 2).map((point) => around(point, pedestalSize)),
  ...eggs.slice(2).map((point) => around(point, nestSize)),
  nestBack,
  incubatorBody,
  ...cliffs,
  ...boulders.map((rock) => around(rock.at, rock.half)),
  ...savannaTrees.map((tree) => around(tree, trunk)),
];

// What stands in the sky garden, and in the places of the second quest.
export const loftSolids: readonly Box[] = [
  around(loftHole, holeSize),
  around(loftTree, treeSize),
  ...gifts.map((gift) => around(gift.where, giftSize)),
  ...parapet,
];
export const lairSolids: readonly Box[] = [
  ...lairWalls,
  ...tanks.map((point) => around(point, tankSize)),
  ...groundRocks,
  around(riddleStone, stoneSize),
  ...lamps.map((point) => around(point, lampSize)),
  around(tablet, stoneSize),
  ...answerStones.map((point) => around(point, stoneSize)),
  ...shafts.map((point) => around(point, shaftSize)),
  ...pumps.map((point) => around(point, pumpSize)),
  around(balcony, balconySize),
  ...cores.map((point) => around(point, coreSize)),
];

export function solids(state: PlayState): readonly Box[] {
  if (state.phase === "lair") return lairSolids;
  if (state.aloft) return loftSolids;
  const now: Box[] = [...fixedSolids];
  vines.forEach((vine, index) => {
    if (!has(state.burnt, index)) now.push(vine);
  });
  now.push(...wallsStanding(state));
  if (!sanctumOpen(state)) now.push(portcullis);
  if (!shrineOpen(state)) now.push(shrineGate);
  if (state.phase === "explore") now.push(fireRunWall);
  if (!state.satchel) now.push(around(satchelSpot, satchelSize));
  if (state.phase === "out" || state.phase === "hatching") now.push(exitRubble);
  return now;
}

const roomList = [
  ...roomIds.map((id) => rooms[id]),
  loft,
  grounds,
  ...floorsOf,
];

// Whether the dragon can stand at a point: inside some room, touching nothing solid.
export function standable(point: Point, blocking: readonly Box[]): boolean {
  return (
    roomList.some((room) => inside(point, room)) &&
    !blocking.some((solid) => touches(point, solid))
  );
}

// The room a point is in (the first that holds it), or null between rooms.
export function roomAt(point: Point): RoomId | null {
  return roomIds.find((id) => inside(point, rooms[id], 0)) ?? null;
}
