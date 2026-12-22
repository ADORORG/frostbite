import { refuse } from "@frostbite/game-sdk/run-inputs";
import type { Stepped } from "@frostbite/game-sdk/run-record";

import {
  airHopsMost,
  dashesMost,
  flyBase,
  flyPerLevel,
  blastAhead,
  blastCone,
  blastCost,
  blastFar,
  blastFire,
  blastFull,
  blastLeast,
  blastNear,
  blastReach,
  boltStep,
  fireRest,
  flightGain,
  flightLevels,
  hopCost,
  hopTicks,
  hopsPerLevel,
  rollsPerAirHop,
  rollsPerDash,
  visionGain,
  visionLevels,
  visionRest,
  visionTicks,
} from "./constants.ts";
import { alive, blastBananas } from "./bananas.ts";
import { burnables, scorch } from "./fire.ts";
import {
  distanceSquared,
  headings,
  headingTo,
  inCone,
  type Point,
  stepFrom,
  within,
} from "./geometry.ts";
import { portcullis } from "./level.ts";
import { blastGuards, thereNow } from "./guards.ts";
import { coreSize } from "./places.ts";
import { breakWalls, wallSpots } from "./secrets.ts";
import { gateShut, gateSpot, smashGate } from "./snare.ts";
import { has } from "./state.ts";
import type { PlayState } from "./types.ts";

// The dragon's powers beyond its breath, and the skills that grow as it uses them.
//
// The charged blast: held, the dragon gathers its fire into a bolt (spending fire as it charges, up to a full charge in a second and a
// half); let go, it turns to what it has locked on to (the nearest thing ahead that burns, or a rock coming down, within nine metres) and
// throws the bolt, which bursts where it lands: everything that burns within the burst catches at once, and rocks still falling there
// are blown apart. The burst reaches further the longer it charged. With nothing locked, the bolt flies straight ahead.
//
// Dragon vision: for a few seconds the world runs at half speed (the traps, the falling rocks, the collapse) and a hop becomes a long
// leap the way the dragon is steered. Each use makes the next last longer.
//
// Skills: every ten hops it flies a little longer on each hop; every eight rolls it learns another hop in the air before it lands.

// What the dragon locks on to: a thing that burns (its index among them) or a falling rock (its index among the rocks).
export interface Lock {
  readonly kind: "burnable" | "rock" | "wall" | "banana" | "gate" | "guard";
  readonly index: number;
  readonly where: Point;
  // How wide it is, for something bigger than its middle.
  readonly wide?: number;
}

// Something big is locked on to from further off to its side and from further away, and before anything small a little nearer: standing
// before a pump, the dragon means the pump, not the banana that runs past it. Of the rest it is the one it faces most nearly: how far
// off its line a thing stands counts for `aimed` times how far away it is.
const wideCone = 760;
const aimed = 8;

export function lockOn(state: PlayState): Lock | null {
  let best: Lock | null = null;
  let nearest = Number.POSITIVE_INFINITY;
  const consider = (lock: Lock): void => {
    const wide = lock.wide ?? 0;
    const cone = wide > 0 ? wideCone : blastCone;
    if (!inCone(state, state.facing, lock.where, blastReach + wide, cone))
      return;
    const [hx, hz] = headings[state.facing] ?? [0, 0];
    const beside = Math.trunc(
      ((lock.where.x - state.x) * hz - (lock.where.z - state.z) * hx) / 1000,
    );
    const far = Math.trunc(
      (distanceSquared(state, lock.where) + aimed * beside * beside) /
        (wide > 0 ? 4 : 1),
    );
    if (far < nearest) [best, nearest] = [lock, far];
  };
  burnables.forEach((thing, index) => {
    if (thing.done(state)) return;
    const wide = thing.wide ?? (thing.tough === undefined ? 0 : coreSize);
    consider({
      index,
      kind: "burnable",
      where: thing.where,
      ...(wide > 0 ? { wide } : {}),
    });
  });
  state.rocks.forEach((rock, index) => {
    if (rock.lands > state.world)
      consider({ index, kind: "rock", where: rock });
  });
  wallSpots.forEach((where, index) => {
    if (!has(state.broken, index)) consider({ index, kind: "wall", where });
  });
  if (gateShut(state))
    consider({
      index: 0,
      kind: "gate",
      where: {
        x: gateSpot.x,
        z: Math.max(portcullis.z0, Math.min(portcullis.z1, state.z)),
      },
    });
  state.bananas.forEach((banana, index) => {
    if (alive(banana) && banana.out <= state.tick)
      consider({ index, kind: "banana", where: banana });
  });
  state.lair?.guards.forEach((guard, index) => {
    if (thereNow(state, guard, index))
      consider({ index, kind: "guard", where: guard });
  });
  return best;
}

// How far a bolt charged `charge` ticks bursts.
export const burstOf = (charge: number): number =>
  blastNear +
  Math.trunc(
    ((blastFar - blastNear) * Math.min(charge, blastFull)) / blastFull,
  );

export function blastInput(state: PlayState, on: 0 | 1): Stepped<PlayState> {
  if (state.phase === "hatching") return refuse("the eggs are hatching");
  if (on === 1) {
    if (state.charging) return refuse("already charging");
    if (state.fire < blastFire) return refuse("not enough fire to charge");
    return {
      ok: true,
      state: { ...state, breathing: false, charge: 0, charging: true },
    };
  }
  if (!state.charging) return refuse("not charging");
  const released = { ...state, charge: 0, charging: false };
  if (state.charge < blastLeast || state.bolt !== null)
    return { ok: true, state: released };
  const lock = lockOn(state);
  const facing = lock === null ? state.facing : headingTo(state, lock.where);
  const where = lock?.where ?? stepFrom(state, state.facing, blastAhead);
  const flight = Math.max(
    1,
    Math.ceil(Math.sqrt(distanceSquared(state, where)) / boltStep),
  );
  return {
    ok: true,
    state: {
      ...released,
      blasts: state.blasts + 1,
      chain: state.chain + (state.airborne > 0 ? 1 : 0),
      bolt: {
        lands: state.tick + flight,
        reach: burstOf(state.charge),
        x: where.x,
        z: where.z,
      },
      facing,
    },
  };
}

// The burst: everything that burns within reach catches, rocks still falling within reach are blown apart, cracked walls within reach
// break (and the sanctum's gate, if it is down), and bananas within reach are sent flying.
export function burst(
  state: PlayState,
  bolt: NonNullable<PlayState["bolt"]>,
): PlayState {
  let next: PlayState = { ...state, bolt: null };
  const heat = [...state.heat];
  burnables.forEach((thing, index) => {
    if (within(bolt, thing.where, bolt.reach)) next = scorch(next, index, heat);
  });
  const rocks = next.rocks.filter(
    (rock) => rock.lands <= next.world || !within(bolt, rock, bolt.reach),
  );
  return blastGuards(
    blastBananas(
      smashGate(
        breakWalls({ ...next, heat, rocks }, bolt, bolt.reach),
        bolt,
        bolt.reach,
      ),
      bolt,
      bolt.reach,
    ),
    bolt,
    bolt.reach,
  );
}

// A tick of the powers: the charge builds while there is fire for it, the bolt flies and bursts, and vision runs down and rests.
export function powersTick(state: PlayState): PlayState {
  let next = state;
  if (next.charging && next.charge < blastFull && next.fire >= blastCost)
    next = {
      ...next,
      charge: next.charge + 1,
      fire: next.fire - blastCost,
      fireRest,
    };
  if (next.bolt !== null && next.tick >= next.bolt.lands)
    next = burst(next, next.bolt);
  if (next.vision > 0) {
    const vision = next.vision - 1;
    next = { ...next, vision, visionRest: vision === 0 ? visionRest : 0 };
  } else if (next.visionRest > 0)
    next = { ...next, visionRest: next.visionRest - 1 };
  return next;
}

// How long dragon vision lasts now.
export const visionFor = (state: PlayState): number =>
  visionTicks + visionGain * Math.min(visionLevels, state.visions);

export function visionInput(state: PlayState): Stepped<PlayState> {
  if (state.phase === "hatching") return refuse("the eggs are hatching");
  if (state.vision > 0 || state.visionRest > 0)
    return refuse("dragon vision is resting");
  return {
    ok: true,
    state: { ...state, vision: visionFor(state), visions: state.visions + 1 },
  };
}

// The skills: how long a hop flies, and how many hops it may take in the air.
export const flightOf = (state: PlayState): number =>
  hopTicks +
  flightGain * Math.min(flightLevels, Math.trunc(state.hops / hopsPerLevel));

// The Feather Charm (the eighth relic) gives one more, and longer flight.
const feathered = (state: PlayState): number => (state.relics >> 7) & 1;
export const airHopsOf = (state: PlayState): number =>
  Math.min(airHopsMost, 1 + Math.trunc(state.rolls / rollsPerAirHop)) +
  feathered(state);

// The flight skill's level (0 to `flightLevels`), how long it may fly in one jump, and how many dashes it may make in the air.
export const flightLevelOf = (state: PlayState): number =>
  Math.min(flightLevels, Math.trunc(state.hops / hopsPerLevel));
export const flyMaxOf = (state: PlayState): number =>
  flyBase + flyPerLevel * (flightLevelOf(state) + feathered(state));
export const dashesOf = (state: PlayState): number =>
  Math.min(dashesMost, 1 + Math.trunc(state.rolls / rollsPerDash));

// Flapping held or let go. Starting to fly in the air counts toward the jump's combo (once a jump).
export function flyInput(state: PlayState, on: 0 | 1): Stepped<PlayState> {
  if (state.phase === "hatching") return refuse("the eggs are hatching");
  const flapping = on === 1;
  if (flapping === state.flapping) return refuse("already so");
  const starts = flapping && state.airborne > 0 && state.flown === 0;
  return {
    ok: true,
    state: { ...state, chain: state.chain + (starts ? 1 : 0), flapping },
  };
}

// A hop: up on its wings from the ground, or again in the air while it has hops in the air left; in dragon vision, a long leap the way
// it is steered.
export function hopInput(state: PlayState): Stepped<PlayState> {
  if (state.phase === "hatching") return refuse("the eggs are hatching");
  if (state.falling > 0) return refuse("it is clawing its way out");
  if (state.rolling > 0) return refuse("not on the ground");
  const inAir = state.airborne > 0;
  if (inAir && state.airHops >= airHopsOf(state))
    return refuse("no hop left in the air");
  if (state.stamina < hopCost) return refuse("too tired to hop");
  const leaping = state.vision > 0 || (inAir && state.leaping);
  return {
    ok: true,
    state: {
      ...state,
      airHops: inAir ? state.airHops + 1 : 0,
      airborne: flightOf(state),
      chain: inAir ? state.chain + 1 : 1,
      facing: leaping && state.way >= 0 ? state.way : state.facing,
      hops: state.hops + 1,
      leaping,
      stamina: state.stamina - hopCost,
    },
  };
}
