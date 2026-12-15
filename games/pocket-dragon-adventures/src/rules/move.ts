import {
  full,
  rollStep,
  runCost,
  runStep,
  staminaBack,
  walkStep,
} from "./constants.ts";
import { type Box, type Point, stepFrom } from "./geometry.ts";
import type { PlayState } from "./types.ts";
import { solids, standable } from "./world.ts";

// One step of `size` toward a heading, sliding along whatever it meets and gliding round corners, so the dragon never sticks against a
// wall or a pillar while there is any way on: the whole step if it is clear, else its east-west part, else its north-south part; then
// the same at half the step (to close the last gap to a wall); then half a step a sixteenth or an eighth of a turn either side (round
// the corner of a pillar or a doorway); else none. Pushed square into a flat wall it stays put.
export function slide(
  from: Point,
  heading: number,
  size: number,
  blocking: readonly Box[],
): Point {
  const tries: Point[] = [];
  for (const part of [size, Math.floor(size / 2)]) {
    const whole = stepFrom(from, heading, part);
    tries.push(whole, { x: whole.x, z: from.z }, { x: from.x, z: whole.z });
  }
  for (const turn of [1, -1, 2, -2])
    tries.push(
      stepFrom(from, (heading + turn + 16) % 16, Math.floor(size / 2)),
    );
  return (
    tries.find(
      (point) =>
        (point.x !== from.x || point.z !== from.z) &&
        standable(point, blocking),
    ) ?? from
  );
}

// The dragon's move for one tick: a roll carries it on the way it faces; otherwise it walks (or, held to run with stamina in hand, runs on
// all fours) the way it is steered, and turns to face that way; in the middle of a plasma nova it stays put. Running spends stamina;
// anything else gets it back.
export function moveDragon(state: PlayState): PlayState {
  if (state.phase === "hatching") return state;
  const rolling = state.rolling > 0;
  const steering = state.way >= 0;
  const runs =
    !rolling && steering && state.running && state.stamina >= runCost;
  const size =
    state.nova > 0
      ? 0
      : rolling
        ? rollStep
        : steering
          ? runs
            ? runStep
            : walkStep
          : 0;
  const heading = rolling || !steering ? state.facing : state.way;
  const stamina = runs
    ? state.stamina - runCost
    : rolling
      ? state.stamina
      : Math.min(full, state.stamina + staminaBack);
  if (size === 0) return { ...state, stamina };
  const next = slide(state, heading, size, solids(state));
  return { ...state, facing: heading, stamina, x: next.x, z: next.z };
}
