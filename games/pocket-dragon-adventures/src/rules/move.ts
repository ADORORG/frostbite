import {
  flyStep,
  full,
  leapStep,
  rollStep,
  runCost,
  runStep,
  slowFloor,
  staminaBack,
  walkStep,
} from "./constants.ts";
import { type Box, headingCount, type Point, stepFrom } from "./geometry.ts";
import { tripped } from "./hoses.ts";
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
  // Anything else a step may be stopped by.
  barred: (to: Point) => boolean = () => false,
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
        standable(point, blocking) &&
        !barred(point),
    ) ?? from
  );
}

// The share of its pace (out of a thousand) the dragon walks and runs at: all of it at full health, less as it is hurt, down to
// `slowFloor` at none.
export const paceOf = (health: number): number =>
  slowFloor + Math.trunc(((full - slowFloor) * Math.max(0, health)) / full);

// Never shut in: if anything has come to stand where the dragon is (a gate closing, rubble falling), it is put at the nearest place it
// can stand, looking outward a tenth of a metre further each ring, the sixteen ways round.
export function unstick(state: PlayState): PlayState {
  const blocking = solids(state);
  if (standable(state, blocking)) return state;
  for (let reach = 100; reach <= 6_000; reach += 100)
    for (let heading = 0; heading < headingCount; heading += 1) {
      const point = stepFrom(state, heading, reach);
      if (standable(point, blocking))
        return { ...state, x: point.x, z: point.z };
    }
  return state;
}

// The dragon's move for one tick: a roll carries it on the way it faces, and so does a leap in dragon vision; otherwise it walks (or,
// held to run with stamina in hand, runs on all fours) the way it is steered, more slowly the more it is hurt, and turns to face that
// way; in the middle of a plasma nova it stays put. Running spends stamina; on the ground, anything else gets it back.
export function moveDragon(state: PlayState): PlayState {
  if (state.phase === "hatching" || state.falling > 0) return state;
  const rolling = state.rolling > 0;
  const leaping = state.leaping && state.airborne > 0;
  const steering = state.way >= 0;
  const runs =
    !rolling &&
    !leaping &&
    steering &&
    state.running &&
    state.stamina >= runCost;
  const pace = paceOf(state.health);
  // On the wing (held up past its hop), held to run is held to fly fast.
  const fast = state.flapping && state.airborne > 0 ? flyStep : runStep;
  const size =
    state.nova > 0
      ? 0
      : rolling
        ? rollStep
        : leaping
          ? leapStep
          : steering
            ? Math.trunc(((runs ? fast : walkStep) * pace) / full)
            : 0;
  const heading = rolling || leaping || !steering ? state.facing : state.way;
  const stamina = runs
    ? state.stamina - runCost
    : rolling || state.airborne > 0
      ? state.stamina
      : Math.min(full, state.stamina + staminaBack);
  if (size === 0) return { ...state, stamina };
  const next = slide(state, heading, size, solids(state), (to) =>
    tripped(state, to),
  );
  return { ...state, facing: heading, stamina, x: next.x, z: next.z };
}
