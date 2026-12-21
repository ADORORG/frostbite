import {
  braziersNeed,
  fireBack,
  fireCone,
  fireCost,
  fireReach,
  fireRest,
  full,
  trapsNeed,
  vinesNeed,
} from "./constants.ts";
import { at, inCone, type Point } from "./geometry.ts";
import { breatheOnBananas } from "./bananas.ts";
import { braziers, trapAt, traps, vines } from "./level.ts";
import { has, trapHeat, vineHeat } from "./state.ts";
import type { PlayState } from "./types.ts";

// The dragon's fire. While it breathes, fire drains and everything that burns in the cone before its snout takes heat, a tick at a time:
// a brazier catches after 20 ticks, a vine curtain burns away after 30, a laser rune goes dark after 25. When it stops, its fire comes back
// after a short rest. Out of fire, it stops breathing until it is pressed again.

// What fire can work on, in the order of `heat`: where each is, how much heat it needs, and whether it is done already.
interface Burnable {
  readonly where: Point;
  readonly need: number;
  readonly done: (state: PlayState) => boolean;
  readonly finish: (state: PlayState) => PlayState;
}

const vineMiddle = (index: number): Point => {
  const vine = vines[index];
  return vine === undefined
    ? at(0, 0)
    : at(
        Math.trunc((vine.x0 + vine.x1) / 2),
        Math.trunc((vine.z0 + vine.z1) / 2),
      );
};

export const burnables: readonly Burnable[] = [
  ...braziers.map((where, index) => ({
    done: (state: PlayState) => has(state.lit, index),
    finish: (state: PlayState) => ({ ...state, lit: state.lit | (1 << index) }),
    need: braziersNeed,
    where,
  })),
  ...vines.map((_, index) => ({
    done: (state: PlayState) => has(state.burnt, index),
    finish: (state: PlayState) => ({
      ...state,
      burnt: state.burnt | (1 << index),
    }),
    need: vinesNeed,
    where: vineMiddle(index),
  })),
  ...traps.map((x, index) => ({
    done: (state: PlayState) => has(state.dark, index),
    finish: (state: PlayState) => ({
      ...state,
      dark: state.dark | (1 << index),
    }),
    need: trapsNeed,
    where: trapAt(x),
  })),
];

export const firstVine = vineHeat;
export const firstTrap = trapHeat;

function heatUp(state: PlayState): PlayState {
  let next = state;
  const heat = [...state.heat];
  burnables.forEach((thing, index) => {
    if (
      thing.done(next) ||
      !inCone(state, state.facing, thing.where, fireReach, fireCone)
    )
      return;
    const now = (heat[index] ?? 0) + 1;
    heat[index] = now;
    if (now >= thing.need) next = thing.finish(next);
  });
  return { ...next, heat };
}

export function breathe(state: PlayState): PlayState {
  if (state.breathing && state.fire > 0 && state.phase !== "hatching") {
    const fire = Math.max(0, state.fire - fireCost);
    return breatheOnBananas(
      heatUp({
        ...state,
        breathed: true,
        breaths: state.breaths + 1,
        breathing: fire > 0,
        fire,
        fireRest,
      }),
    );
  }
  if (state.fireRest > 0)
    return { ...state, breathing: false, fireRest: state.fireRest - 1 };
  return {
    ...state,
    breathing: false,
    fire: Math.min(full, state.fire + fireBack),
  };
}
