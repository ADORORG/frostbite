import { carried, carry } from "./carry.ts";
import {
  comboAt,
  flyCost,
  full,
  maxTicks,
  rollRest,
  visionEvery,
} from "./constants.ts";
import { collapse, getOut, rocksFall } from "./escape.ts";
import { chaseTick } from "./chase.ts";
import { breathe } from "./fire.ts";
import { gather } from "./act.ts";
import { guidedSlow, inScene } from "./guide.ts";
import { fireRun, lasers, rocksLand } from "./harm.ts";
import { knockedOut, lairTick } from "./lair.ts";
import { loftTick } from "./loft.ts";
import { moveDragon, unstick } from "./move.ts";
import { pitfall } from "./pits.ts";
import { flyMaxOf, powersTick } from "./powers.ts";
import { bananasTick, makeBunch } from "./bananas.ts";
import { inMoment, isPondering, readScroll, startMoments } from "./moments.ts";
import { gatherPlasma, novaTick } from "./plasma.ts";
import { gatherRelics, relicsTick } from "./relics.ts";
import { gatherSatchel } from "./satchel.ts";
import { gatherScrolls } from "./secrets.ts";
import { clearOf } from "./snare.ts";
import { sealMoment } from "./world.ts";
import type { PlayState } from "./types.ts";

// One tick of the world, in a fixed order: the dragon is freed if anything has closed on it, it moves, its timers run down, it breathes
// and its powers run (the charge, the bolt, dragon vision), it picks up what it walks over (plasma
// too), its plasma nova goes on, the traps do what they do, the collapse comes on, Defu's Lair has its turn, and the run ends if the dragon
// is spent, out of time, or Defu's rocket has been cracked open.
function countDown(state: PlayState): PlayState {
  const rolling = Math.max(0, state.rolling - 1);
  // Flapping keeps it up while it has the stamina and the skill to fly on.
  const flying =
    state.flapping &&
    state.airborne > 0 &&
    state.flown < flyMaxOf(state) &&
    state.stamina >= flyCost;
  const airborne = flying ? state.airborne : Math.max(0, state.airborne - 1);
  const landed = airborne === 0 && state.airborne > 0;
  const combo = landed && state.chain >= comboAt;
  return {
    ...state,
    airborne,
    airHops: airborne === 0 ? 0 : state.airHops,
    bestChain: landed
      ? Math.max(state.bestChain, state.chain)
      : state.bestChain,
    chain: airborne === 0 ? 0 : state.chain,
    combos: state.combos + (combo ? 1 : 0),
    dashes: airborne === 0 ? 0 : state.dashes,
    flown: airborne === 0 ? 0 : state.flown + (flying ? 1 : 0),
    lastChain: landed ? state.chain : state.lastChain,
    leaping: airborne > 0 && state.leaping,
    stamina: state.stamina - (flying ? flyCost : 0),
    hurt: Math.max(0, state.hurt - 1),
    rollRest: state.rolling === 1 ? rollRest : Math.max(0, state.rollRest - 1),
    rolling,
  };
}

// How long a dragon brought back is safe.
const reviveGuard = 90;
function finishIfDone(state: PlayState): PlayState {
  if (state.ended) return state;
  if (state.health <= 0) {
    // A life to spare brings it back on its feet, half healed and safe for a moment.
    if (state.lives > 0)
      return {
        ...state,
        health: full / 2,
        hurt: reviveGuard,
        lives: state.lives - 1,
        revived: state.tick,
      };
    // In the Lair it is not over yet.
    if (state.phase === "lair" || state.phase === "chase")
      return knockedOut(state);
    return { ...state, cause: "fainted", ended: true, health: 0 };
  }
  if (state.tick >= maxTicks) return { ...state, cause: "time", ended: true };
  return state;
}

export function stepTick(state: PlayState): PlayState {
  if (state.ended) return state;
  // The world's clock runs every tick; one tick in five in dragon vision, and every other tick while the escape's guide slows it.
  const tick = state.tick + 1;
  // In the escape's opening scene, and in any of the Depths' moments, the world holds still, and so does the dragon.
  const scene = inScene(state) || inMoment(state);
  const slowed =
    scene ||
    (state.vision > 0 && tick % visionEvery !== 0) ||
    (guidedSlow(state) && tick % 2 === 1);
  let next: PlayState = {
    ...state,
    pondered: state.pondered + (isPondering(state) ? 1 : 0),
    tick,
    world: slowed ? state.world : state.world + 1,
  };
  // On the road there is only the road.
  if (next.phase === "chase")
    return finishIfDone(lairTick(chaseTick(next), slowed));
  next = unstick(next);
  if (!scene) next = carried(next) ? carry(next) : moveDragon(next);
  next = breathe(next);
  next = powersTick(next);
  next = gather(next);
  next = gatherPlasma(next);
  next = readScroll(next, gatherScrolls(next));
  next = gatherSatchel(relicsTick(gatherRelics(next)));
  next = bananasTick(next, inMoment(next));
  next = novaTick(next);
  if (!inMoment(next)) next = rocksLand(fireRun(lasers(next)));
  if (!slowed) next = collapse(next);
  next = rocksFall(next);
  next = getOut(next);
  next = loftTick(next);
  next = lairTick(next, slowed);
  next = clearOf(pitfall(countDown(next)));
  next = startMoments(next);
  // The seal's moment begins: the bunch waits behind the gate for it to open.
  if (
    next.moment === sealMoment &&
    next.momentAt === next.tick &&
    next.bananas.length === 0
  )
    next = { ...next, bananas: makeBunch(next.tick) };
  return finishIfDone(next);
}

// Plays the world forward to a tick (no further than the longest a run may last), stopping early if the run ends.
export function advanceTo(state: PlayState, tick: number): PlayState {
  let next = state;
  while (!next.ended && next.tick < tick) next = stepTick(next);
  return next;
}
