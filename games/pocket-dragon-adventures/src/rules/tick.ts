import { maxTicks, rollRest } from "./constants.ts";
import { collapse, getOut, hatching, rocksFall } from "./escape.ts";
import { breathe } from "./fire.ts";
import { gather } from "./act.ts";
import { fireRun, lasers, rocksLand } from "./harm.ts";
import { moveDragon } from "./move.ts";
import { gatherPlasma, novaTick } from "./plasma.ts";
import type { PlayState } from "./types.ts";

// One tick of the world, in a fixed order: the dragon moves, its timers run down, it breathes, it picks up what it walks over (plasma
// too), its plasma nova goes on, the traps do what they do, the collapse comes on, and the run ends if the dragon is spent, out of time,
// or the eggs have hatched.
function countDown(state: PlayState): PlayState {
  const rolling = Math.max(0, state.rolling - 1);
  return {
    ...state,
    airborne: Math.max(0, state.airborne - 1),
    hurt: Math.max(0, state.hurt - 1),
    rollRest: state.rolling === 1 ? rollRest : Math.max(0, state.rollRest - 1),
    rolling,
  };
}

function finishIfDone(state: PlayState): PlayState {
  if (state.ended) return state;
  if (state.health <= 0)
    return { ...state, cause: "fainted", ended: true, health: 0 };
  if (state.tick >= maxTicks) return { ...state, cause: "time", ended: true };
  return state;
}

export function stepTick(state: PlayState): PlayState {
  if (state.ended) return state;
  let next: PlayState = { ...state, tick: state.tick + 1 };
  next = moveDragon(next);
  next = breathe(next);
  next = gather(next);
  next = gatherPlasma(next);
  next = novaTick(next);
  next = lasers(next);
  next = fireRun(next);
  next = rocksLand(next);
  next = collapse(next);
  next = rocksFall(next);
  next = getOut(next);
  next = hatching(next);
  next = countDown(next);
  return finishIfDone(next);
}

// Plays the world forward to a tick (no further than the longest a run may last), stopping early if the run ends.
export function advanceTo(state: PlayState, tick: number): PlayState {
  let next = state;
  while (!next.ended && next.tick < tick) next = stepTick(next);
  return next;
}
