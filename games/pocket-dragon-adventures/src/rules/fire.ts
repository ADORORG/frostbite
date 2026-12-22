import {
  braziersNeed,
  burstHeat,
  coreDelay,
  coresNeed,
  fireBack,
  fireCone,
  fireCost,
  fireReach,
  fireRest,
  full,
  hatchNeed,
  lampNeed,
  pumpsNeed,
  trapsNeed,
  vinesNeed,
} from "./constants.ts";
import { at, inCone, type Point } from "./geometry.ts";
import { breatheOnBananas } from "./bananas.ts";
import { braziers, trapAt, traps, vines } from "./level.ts";
import {
  allCores,
  cores,
  lamps,
  pumps,
  pumpSize,
  rocket,
  rocketSize,
} from "./places.ts";
import { breatheOnGuards, loose } from "./guards.ts";
import { lampsLit, lightLamp } from "./riddles.ts";
import { starred } from "./loft.ts";
import { has, lampHeat, trapHeat, vineHeat } from "./state.ts";
import type { PlayState } from "./types.ts";

// The dragon's fire. While it breathes, fire drains and everything that burns in the cone before its snout takes heat, a tick at a time:
// a brazier catches after 20 ticks, a vine curtain burns away after 30, a laser rune goes dark after 25. When it stops, its fire comes back
// after a short rest. Out of fire, it stops breathing until it is pressed again.

// What fire can work on, in the order of `heat`: where each is, how much heat it needs, and whether it is done already.
interface Burnable {
  readonly where: Point;
  readonly need: number;
  readonly done: (state: PlayState) => boolean;
  // How much heat a burst gives it, for what is too tough to go in one (else it goes at once).
  readonly tough?: number;
  // How far its edge is from its middle, for what is too big to reach the middle of.
  readonly wide?: number;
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
  // The four lamps outside the Lair, lit in the riddle's order or not at all.
  ...lamps.map((where, index) => ({
    done: (state: PlayState) =>
      state.phase !== "lair" ||
      state.lair === null ||
      state.lair.stage !== 0 ||
      has(state.lair.lamps, index) ||
      state.lair.lamps === lampsLit,
    finish: (state: PlayState) => lightLamp(state, index),
    need: lampNeed,
    where,
  })),
  // The Lair's power cores: each one broken holds the launch back. Then the rocket, once its shield is down.
  ...cores.map((where, index) => ({
    done: (state: PlayState) =>
      state.phase !== "lair" || has(state.lair?.cores ?? 0, index),
    finish: (state: PlayState) =>
      state.lair === null
        ? state
        : {
            ...state,
            lair: {
              ...state.lair,
              cores: state.lair.cores | (1 << index),
              launchAt: state.lair.launchAt + coreDelay,
            },
          },
    need: coresNeed,
    tough: burstHeat,
    where,
  })),
  {
    done: (state: PlayState) =>
      state.phase !== "lair" ||
      state.lair === null ||
      state.lair.cores !== allCores ||
      state.lair.spilled,
    finish: (state: PlayState) =>
      state.lair === null
        ? state
        : { ...state, lair: { ...state.lair, spilled: true } },
    need: hatchNeed,
    tough: burstHeat,
    where: rocket,
    wide: rocketSize,
  },
  // The pumps on the loading floor. Each one stopped lets the banana that was working it loose.
  ...pumps.map((where, index) => ({
    done: (state: PlayState) =>
      state.phase !== "lair" || has(state.lair?.pumps ?? 0, index),
    finish: (state: PlayState) =>
      state.lair === null
        ? state
        : loose(
            {
              ...state,
              lair: { ...state.lair, pumps: state.lair.pumps | (1 << index) },
            },
            at(where.x, where.z + pumpSize + 900),
          ),
    need: pumpsNeed,
    tough: burstHeat,
    where,
    wide: pumpSize,
  })),
];

// A burst reaching thing `index`: it goes at once, or, if it is tough, takes a good part of the heat it needs (twice that with star
// fire). Writes its heat, and gives the state after.
export function scorch(
  state: PlayState,
  index: number,
  heat: number[],
): PlayState {
  const thing = burnables[index];
  if (thing === undefined || thing.done(state)) return state;
  const now =
    thing.tough === undefined
      ? thing.need
      : (heat[index] ?? 0) + thing.tough * (starred(state) ? 2 : 1);
  heat[index] = Math.min(thing.need, now);
  return now >= thing.need ? thing.finish(state) : state;
}

export const firstVine = vineHeat;
export const firstTrap = trapHeat;

function heatUp(state: PlayState): PlayState {
  let next = state;
  const heat = [...state.heat];
  burnables.forEach((thing, index) => {
    if (
      thing.done(next) ||
      !inCone(
        state,
        state.facing,
        thing.where,
        fireReach + (thing.wide ?? 0),
        fireCone,
      )
    )
      return;
    const now = (heat[index] ?? 0) + (starred(state) ? 2 : 1);
    heat[index] = now;
    if (now >= thing.need) next = thing.finish(next);
  });
  // A wrong lamp puts them all out, and their heat with it.
  if (state.lair !== null && next.lair?.lamps === 0)
    lamps.forEach((_, index) => {
      if (has(state.lair?.lamps ?? 0, index)) heat[lampHeat + index] = 0;
    });
  return { ...next, heat };
}

export function breathe(state: PlayState): PlayState {
  if (state.breathing && state.fire > 0 && state.phase !== "hatching") {
    const fire = Math.max(0, state.fire - fireCost);
    return breatheOnGuards(
      breatheOnBananas(
        heatUp({
          ...state,
          breathed: true,
          breaths: state.breaths + 1,
          breathing: fire > 0,
          fire,
          fireRest,
        }),
      ),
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
