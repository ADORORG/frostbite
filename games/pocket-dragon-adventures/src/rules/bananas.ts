import { fireCone, fireReach } from "./constants.ts";
import {
  at,
  headingTo,
  inCone,
  inside,
  type Point,
  stepFrom,
  within,
} from "./geometry.ts";
import { hit } from "./harm.ts";
import { rooms } from "./level.ts";
import type { Banana, PlayState } from "./types.ts";
import { solids, standable } from "./world.ts";

// The banana bunch: sixteen little creatures shaped like bananas, sealed in behind the shrine gate. When the seal burns open they pour
// out through it, one after another, scatter across the Crossing and swarm the dragon: they run in a ring round it, and by turns dart in
// to nibble (a small hurt, and the nibbler backs off a while). They keep to the Crossing, the shrine's neck and the shrine. Fire blasts
// them away: the breath (any in its cone), the charged blast's burst, the nova and the flute's helper all send them flying, each for
// good. When the escape begins, those left run off. A draft for the owner: the count, their pace and the bite.
export const bananaCount = 16;
// The tick of the seal's moment the first banana runs out at, and the ticks between one banana and the next.
export const bananasOut = 125;
export const bananaGap = 4;
// How far a banana runs in a tick, and darting in.
export const bananaStep = 70;
export const bananaDart = 115;
// How close it nibbles from, how much a nibble hurts, and how long the nibbler backs off.
export const biteReach = 520;
export const bite = 30;
export const backOff = 45;
// The ring they run round the dragon (about the reach of its fire, so they must be chased or caught darting in), and how often each
// darts in (for how long). Out from the gate, each first scatters across the Crossing for a moment and a half.
export const ringReach = 2_800;
const scatterTicks = 45;
const gateFront = at(0, -24_000);
const dartEvery = 120;
const dartTicks = 20;

// Where they wait behind the gate: four rows of four in the shrine's neck.
const waiting = (index: number): Point =>
  at(-1_200 + (index % 4) * 800, -27_400 - Math.trunc(index / 4) * 550);

// Where the bunch keeps to: the Crossing, the shrine's neck and the shrine.
const grounds = [rooms.crossing, rooms.shrineNeck, rooms.shrine];
const onGrounds = (point: Point): boolean =>
  grounds.some((room) => inside(point, room, 200));

export const alive = (banana: Banana): boolean => banana.gone < 0;
export const bananasLeft = (state: PlayState): number =>
  state.bananas.filter(alive).length;
export const bananasBlasted = (state: PlayState): number =>
  state.bananas.filter((banana) => banana.gone >= 0 && !banana.fled).length;

export function makeBunch(from: number): readonly Banana[] {
  return Array.from({ length: bananaCount }, (_, index) => ({
    ...waiting(index),
    fled: false,
    gone: -1,
    out: from + bananasOut + index * bananaGap,
    rest: 0,
  }));
}

// Sends flying every banana still running within `reach` of `from`.
export function blastBananas(
  state: PlayState,
  from: Point,
  reach: number,
): PlayState {
  if (
    !state.bananas.some(
      (banana) => alive(banana) && within(from, banana, reach),
    )
  )
    return state;
  return {
    ...state,
    bananas: state.bananas.map((banana) =>
      alive(banana) && within(from, banana, reach)
        ? { ...banana, gone: state.tick }
        : banana,
    ),
  };
}

// The breath sends flying every banana in its cone.
export function breatheOnBananas(state: PlayState): PlayState {
  const caught = (banana: Banana): boolean =>
    alive(banana) &&
    banana.out <= state.tick &&
    inCone(state, state.facing, banana, fireReach, fireCone);
  if (!state.bananas.some(caught)) return state;
  return {
    ...state,
    bananas: state.bananas.map((banana) =>
      caught(banana) ? { ...banana, gone: state.tick } : banana,
    ),
  };
}

// Where banana `index` makes for now: its place in the ring round the dragon, the dragon itself when it darts in, or away while it backs off.
function aimOf(state: PlayState, banana: Banana, index: number): Point {
  if (banana.rest > state.tick)
    return stepFrom(state, headingTo(state, banana), ringReach * 2);
  if (state.tick - banana.out < scatterTicks)
    return stepFrom(gateFront, (index * 7) % 16, 4_500);
  if ((state.tick + index * 23) % dartEvery < dartTicks) return state;
  const round = (index + Math.trunc(state.tick / 45)) % 16;
  return stepFrom(state, round, ringReach + (index % 3) * 350);
}

function run(
  state: PlayState,
  banana: Banana,
  index: number,
  blocking: Parameters<typeof standable>[1],
): Banana {
  if (!alive(banana) || banana.out > state.tick) return banana;
  const aim = aimOf(state, banana, index);
  const darting = aim === state;
  const size = darting ? bananaDart : bananaStep;
  const way = headingTo(banana, aim);
  // Straight on, or a little to either side, wherever it can run.
  for (const turn of [0, 1, -1, 2, -2]) {
    const to = stepFrom(banana, (way + turn + 16) % 16, size);
    if (
      onGrounds(to) &&
      (standable(to, blocking) || !standable(banana, blocking))
    )
      return { ...banana, x: to.x, z: to.z };
  }
  return banana;
}

// A tick of the bunch: out from behind the gate once its seal burns open, running, nibbling, and running off when the escape begins.
export function bananasTick(state: PlayState, holding: boolean): PlayState {
  if (state.bananas.length === 0) return state;
  if (state.phase !== "explore") {
    if (!state.bananas.some(alive)) return state;
    return {
      ...state,
      bananas: state.bananas.map((banana) =>
        alive(banana) ? { ...banana, fled: true, gone: state.tick } : banana,
      ),
    };
  }
  const blocking = solids(state);
  let next = state;
  const bananas = state.bananas.map((banana, index) => {
    const moved = run(state, banana, index, blocking);
    if (!alive(moved) || moved.out > state.tick || holding) return moved;
    if (moved.rest > state.tick || !within(moved, state, biteReach))
      return moved;
    next = hit(next, bite);
    return { ...moved, rest: state.tick + backOff };
  });
  return { ...next, bananas };
}
