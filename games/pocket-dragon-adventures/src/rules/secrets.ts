import { at, box, type Box, type Point, within } from "./geometry.ts";
import { has } from "./state.ts";
import type { PlayState } from "./types.ts";

// The Depths' secrets. Three cracked walls close three nooks: a charged blast bursting near one, or a plasma nova let loose near one,
// breaks it for good. Six clue scrolls lie about, three in the open and one in each nook, and are picked up by walking over them.
export const crackedWalls: readonly Box[] = [
  box(-4_300, 2_600, -3_700, 5_400),
  box(14_000, -11_800, 17_500, -11_200),
  box(6_700, -40_000, 7_300, -36_500),
];
export const allWalls = 0b111;
// The middle of each cracked wall, which a blast can lock on to.
export const wallSpots: readonly Point[] = crackedWalls.map((wall) =>
  at(Math.trunc((wall.x0 + wall.x1) / 2), Math.trunc((wall.z0 + wall.z1) / 2)),
);
// How far past a wall's middle a burst still breaks it (the walls are long).
export const wallSlack = 1_200;

export const scrolls: readonly Point[] = [
  at(-1_500, 4_000),
  at(2_000, -14_200),
  at(-7_000, -21_300),
  at(-5_600, 4_000),
  at(15_750, -10_200),
  at(8_600, -38_250),
];
export const allScrolls = 0b111111;
export const scrollReach = 600;

// Breaks every cracked wall whose middle lies within `reach` (and the slack) of `from`.
export function breakWalls(
  state: PlayState,
  from: Point,
  reach: number,
): PlayState {
  let broken = state.broken;
  wallSpots.forEach((spot, index) => {
    if (within(from, spot, reach + wallSlack)) broken |= 1 << index;
  });
  return broken === state.broken ? state : { ...state, broken };
}

// The cracked walls still standing.
export const wallsStanding = (state: PlayState): readonly Box[] =>
  crackedWalls.filter((_, index) => !has(state.broken, index));

// Picks up every clue scroll the dragon stands by.
export function gatherScrolls(state: PlayState): PlayState {
  if (state.phase === "hatching") return state;
  let read = state.scrolls;
  scrolls.forEach((spot, index) => {
    if (within(state, spot, scrollReach)) read |= 1 << index;
  });
  return read === state.scrolls ? state : { ...state, scrolls: read };
}
