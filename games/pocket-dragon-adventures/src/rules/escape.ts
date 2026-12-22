import { stepInt } from "@frostbite/game-sdk/seeded";

import {
  collapseHurt,
  collapseShove,
  collapseStep,
  hatchTicks,
  rockEvery,
  rockWarning,
} from "./constants.ts";
import { at } from "./geometry.ts";
import { hit } from "./harm.ts";
import { exitLine, pits, rooms, runMiddle } from "./level.ts";
import type { PlayState } from "./types.ts";
import { solids, standable } from "./world.ts";

// The escape: from the moment the Heart Egg is taken the shrine comes down behind the dragon. The collapse sweeps west after it a little
// slower than it walks; if it catches the dragon it hurts it and throws it on ahead. Rocks fall in the Fire Run ahead of the dragon, their
// shadows showing first. Out past the end of the Fire Run the collapse stops and the way back is sealed.
export const collapseStart = rooms.shrine.x1;

export function collapse(state: PlayState): PlayState {
  if (state.phase !== "escape") return state;
  const front = Math.max(exitLine, state.front - collapseStep);
  let next: PlayState = { ...state, front };
  if (next.x >= front) {
    const shoved = [
      at(front - collapseShove, next.z),
      at(front - collapseShove, runMiddle),
    ].find((point) => standable(point, solids(next)));
    next = { ...hit(next, collapseHurt), caught: next.caught + 1 };
    if (shoved !== undefined) next = { ...next, x: shoved.x, z: shoved.z };
  }
  return next;
}

// A rock falls ahead of the dragon every so often, somewhere across the Fire Run, picked by the run's seeded generator.
export function rocksFall(state: PlayState): PlayState {
  if (state.phase !== "escape" || state.world < state.nextRock) return state;
  const ahead = stepInt(state.rng, 3_001);
  const across = stepInt(ahead.state, 2_001);
  const x = state.x - 1_500 - ahead.value;
  const z = runMiddle - 1_000 + across.value;
  const inRun = x > rooms.fireRun.x0 + 2_000 && x < (pits[1]?.x0 ?? 0) - 700;
  return {
    ...state,
    nextRock: state.world + rockEvery,
    rng: across.state,
    rocks: inRun
      ? [...state.rocks, { lands: state.world + rockWarning, x, z }]
      : state.rocks,
  };
}

// Out of the Depths: past the end of the Fire Run the escape is over.
export function getOut(state: PlayState): PlayState {
  if (state.phase !== "escape" || state.x >= exitLine) return state;
  return { ...state, outAt: state.tick, phase: "out", rocks: [] };
}

// The eggs hatch a while after they go into the incubator, and the run is won.
export function hatching(state: PlayState): PlayState {
  if (state.phase !== "hatching" || state.tick - state.hatchAt < hatchTicks)
    return state;
  return { ...state, cause: "hatched", ended: true };
}
