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

// One step of `size` toward a heading, sliding along whatever it meets: the whole step if it is clear, else only its east-west part, else
// only its north-south part, else none.
export function slide(
  from: Point,
  heading: number,
  size: number,
  blocking: readonly Box[],
): Point {
  const whole = stepFrom(from, heading, size);
  const tries: readonly Point[] = [
    whole,
    { x: whole.x, z: from.z },
    { x: from.x, z: whole.z },
  ];
  return (
    tries.find(
      (point) =>
        (point.x !== from.x || point.z !== from.z) &&
        standable(point, blocking),
    ) ?? from
  );
}

// The dragon's move for one tick: a roll carries it on the way it faces; otherwise it walks (or, held to run with stamina in hand, runs on
// all fours) the way it is steered, and turns to face that way. Running spends stamina; anything else gets it back.
export function moveDragon(state: PlayState): PlayState {
  if (state.phase === "hatching") return state;
  const rolling = state.rolling > 0;
  const steering = state.way >= 0;
  const runs =
    !rolling && steering && state.running && state.stamina >= runCost;
  const size = rolling ? rollStep : steering ? (runs ? runStep : walkStep) : 0;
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
