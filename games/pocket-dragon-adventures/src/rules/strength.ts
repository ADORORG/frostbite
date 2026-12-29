import {
  airHopsMost,
  flightLevels,
  rollsPerAirHop,
  visionLevels,
} from "./constants.ts";
import { flightLevelOf } from "./powers.ts";
import type { PlayState } from "./types.ts";

// The dragon growing in power: how far each of its skills has come (its wings by hops, its speed by rolls, its eyes by dragon vision), and
// when it has the time to feel it. Each step up is a moment of its own (`moments.ts`): the world holds still while the power goes through
// it. It waits for the dragon to be on its feet with nothing else going on, and never comes in the escape, on the road or by the rocket.
export const wings = 0;
export const speed = 1;
export const sight = 2;

// The most each can come to.
export const skillsMost: readonly number[] = [
  flightLevels,
  airHopsMost - 1,
  Math.trunc(visionLevels / 2),
];

export const skillsOf = (state: PlayState): readonly number[] => [
  flightLevelOf(state),
  Math.min(airHopsMost - 1, Math.trunc(state.rolls / rollsPerAirHop)),
  // Every other use of its eyes: the first is the skill itself.
  Math.trunc(Math.min(visionLevels, state.visions) / 2),
];

const calm = (state: PlayState): boolean =>
  state.airborne === 0 &&
  state.rolling === 0 &&
  state.falling === 0 &&
  state.climbing === 0 &&
  state.vision === 0 &&
  state.nova === 0 &&
  state.bolt === null &&
  !state.breathing &&
  !state.charging;

// Whether it could stop to feel it here.
export const mayFeel = (state: PlayState): boolean =>
  state.phase === "explore" ||
  (state.phase === "out" && state.chase === null) ||
  (state.phase === "lair" && state.lair !== null && state.lair.stage < 3);

// The skill that has grown and not yet been felt, or -1.
export const grownSkill = (state: PlayState): number =>
  mayFeel(state) && calm(state)
    ? skillsOf(state).findIndex((level, k) => level > (state.felt[k] ?? 0))
    : -1;
