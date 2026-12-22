import { act } from "../../src/rules/act.ts";
import { spillMoment } from "../../src/rules/moments.ts";
import { startChase } from "../../src/rules/chase.ts";
import { burnables } from "../../src/rules/fire.ts";
import type { Point } from "../../src/rules/geometry.ts";
import { startLair } from "../../src/rules/quests.ts";
import type { Chase, Lair, PlayState } from "../../src/rules/types.ts";

// States to begin a test from in the second quest: on the road, or on any floor of the Lair, with whatever is wanted changed.
export const atTheLair = startLair(2);
const onTheRoad: PlayState = {
  ...startChase(atTheLair),
  hurt: 0,
  moment: 0,
  tick: 900,
};

export const lairOf = (state: PlayState): Lair => {
  if (state.lair === null) throw new Error("there is no Lair");
  return state.lair;
};
export const chaseOf = (state: PlayState): Chase => {
  if (state.chase === null) throw new Error("no kart");
  return state.chase;
};

export const inLair = (
  stage: Lair["stage"],
  more: Partial<Lair> = {},
  rest: Partial<PlayState> = {},
): PlayState => ({
  ...onTheRoad,
  lair: { ...lairOf(onTheRoad), stage, ...more },
  phase: "lair",
  ...rest,
});
export const driving = (more: Partial<Chase> = {}): PlayState => ({
  ...onTheRoad,
  chase: { ...chaseOf(onTheRoad), ...more },
});

// Reaches, and says why if it may not.
export const acted = (state: PlayState): PlayState => {
  const stepped = act(state);
  if (!stepped.ok) throw new Error(stepped.reason);
  return stepped.state;
};
export const standing = (point: Point): Partial<PlayState> => ({
  x: point.x,
  z: point.z,
});
// Which of the things that burn stands at a place.
export const burnableAt = (where: Point): number =>
  burnables.findIndex(
    (one) => one.where.x === where.x && one.where.z === where.z,
  );
// The run won: every core out, the rocket cracked, its last film played.
export const won = (): PlayState =>
  inLair(
    3,
    { cores: 0b111, spilled: true },
    {
      cause: "hatched",
      ended: true,
      moment: spillMoment,
      momentAt: 100,
      x: 0,
      z: -157_000,
    },
  );
