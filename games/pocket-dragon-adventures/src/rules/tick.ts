import { maxTicks, rollRest } from "./constants.ts";
import { collapse, getOut, hatching, rocksFall } from "./escape.ts";
import { breathe } from "./fire.ts";
import { gather } from "./act.ts";
import { guidedSlow, inScene } from "./guide.ts";
import { fireRun, lasers, rocksLand } from "./harm.ts";
import { moveDragon, unstick } from "./move.ts";
import { powersTick } from "./powers.ts";
import { gatherPlasma, novaTick } from "./plasma.ts";
import { gatherScrolls } from "./secrets.ts";
import type { PlayState } from "./types.ts";

// One tick of the world, in a fixed order: the dragon is freed if anything has closed on it, it moves, its timers run down, it breathes
// and its powers run (the charge, the bolt, dragon vision), it picks up what it walks over (plasma
// too), its plasma nova goes on, the traps do what they do, the collapse comes on, and the run ends if the dragon is spent, out of time,
// or the eggs have hatched.
function countDown(state: PlayState): PlayState {
  const rolling = Math.max(0, state.rolling - 1);
  const airborne = Math.max(0, state.airborne - 1);
  return {
    ...state,
    airborne,
    airHops: airborne === 0 ? 0 : state.airHops,
    leaping: airborne > 0 && state.leaping,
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
  // The world's clock runs every tick, and every other tick in dragon vision or while the escape's guide slows it.
  const tick = state.tick + 1;
  // In the escape's opening scene the world holds still, and so does the dragon.
  const scene = inScene(state);
  const slowed =
    scene || ((state.vision > 0 || guidedSlow(state)) && tick % 2 === 1);
  let next: PlayState = {
    ...state,
    tick,
    world: slowed ? state.world : state.world + 1,
  };
  next = unstick(next);
  if (!scene) next = moveDragon(next);
  next = breathe(next);
  next = powersTick(next);
  next = gather(next);
  next = gatherPlasma(next);
  next = gatherScrolls(next);
  next = novaTick(next);
  next = lasers(next);
  next = fireRun(next);
  next = rocksLand(next);
  if (!slowed) next = collapse(next);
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
