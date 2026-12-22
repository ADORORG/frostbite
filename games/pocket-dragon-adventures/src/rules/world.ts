import {
  allRunes,
  braziers,
  brazierSize,
  crossingBraziers,
  cryptBraziers,
  eggs,
  exitRubble,
  fireRunWall,
  incubator,
  incubatorSize,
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

// The things that are always solid: pillars, braziers, rune stones, the two pedestals, the shrine's nest and the incubator.
export const fixedSolids: readonly Box[] = [
  ...pillars,
  ...braziers.map((point) => around(point, brazierSize)),
  ...runeStones.map((point) => around(point, runeSize)),
  ...eggs.slice(0, 2).map((point) => around(point, pedestalSize)),
  ...eggs.slice(2).map((point) => around(point, nestSize)),
  around(incubator, incubatorSize),
];

export function solids(state: PlayState): readonly Box[] {
  const now: Box[] = [...fixedSolids];
  vines.forEach((vine, index) => {
    if (!has(state.burnt, index)) now.push(vine);
  });
  now.push(...wallsStanding(state));
  if (!sanctumOpen(state)) now.push(portcullis);
  if (!shrineOpen(state)) now.push(shrineGate);
  if (state.phase === "explore") now.push(fireRunWall);
  if (state.phase === "out" || state.phase === "hatching") now.push(exitRubble);
  return now;
}

const roomList = roomIds.map((id) => rooms[id]);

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
