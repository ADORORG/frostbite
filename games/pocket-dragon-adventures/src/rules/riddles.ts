import { stepInt } from "@frostbite/game-sdk/seeded";

import { wrongHurt } from "./constants.ts";
import { hit } from "./harm.ts";
import { loose } from "./guards.ts";
import { at } from "./geometry.ts";
import { answerStones, riddleStone } from "./places.ts";
import { countOf } from "./state.ts";
import type { Lair, PlayState } from "./types.ts";

// The Lair's riddles. Outside, a stone says in what order to light three of the four lamps (`script/riddles.ts` holds the words): the right
// three in the right order and the last key rises; a wrong one and they all go out, and a banana jumps out from behind it. In the hall, a
// tablet asks two of its five riddles, each with three stones to choose an answer from: a wrong one stings, and lets another banana loose.

// The lamps in the order they must be lit (sun, moon, star; the cloud is there to be wrong), and the lamps when all three are.
export const lampOrder = [2, 3, 1] as const;
export const lampsLit = lampOrder.reduce(
  (all: number, lamp) => all | (1 << lamp),
  0,
);

export function lightLamp(state: PlayState, lamp: number): PlayState {
  const { lair } = state;
  if (lair === null) return state;
  if (lampOrder[countOf(lair.lamps)] !== lamp)
    return loose({ ...state, lair: { ...lair, lamps: 0 } }, riddleStone);
  const lamps = lair.lamps | (1 << lamp);
  if (lamps !== lampsLit) return { ...state, lair: { ...lair, lamps } };
  // The last key comes up out of the ground in front of the stone.
  const keyAt = lair.keyAt.map((where, key) =>
    key === 2 ? at(riddleStone.x, riddleStone.z + 1_500) : where,
  );
  return { ...state, lair: { ...lair, keyAt, lamps } };
}

// The five riddles the hall may ask: which of its three stones answers each.
export const riddleAnswers: readonly number[] = [1, 0, 2, 0, 1];
export const riddlesAsked = 2;

// Which two it asks this time, by the run's seeded generator.
export function pickRiddles(rng: number): {
  readonly asked: readonly number[];
  readonly rng: number;
} {
  const first = stepInt(rng, riddleAnswers.length);
  const step = stepInt(first.state, riddleAnswers.length - 1);
  return {
    asked: [first.value, (first.value + 1 + step.value) % riddleAnswers.length],
    rng: step.state,
  };
}

// The riddle being asked now, or -1 once they are all answered.
export const riddleNow = (lair: Lair): number =>
  lair.asked[lair.answered] ?? -1;

export function answer(state: PlayState, stone: number): PlayState {
  const { lair } = state;
  const riddle = lair === null ? -1 : riddleNow(lair);
  if (lair === null || riddle < 0) return state;
  if (riddleAnswers[riddle] === stone)
    return { ...state, lair: { ...lair, answered: lair.answered + 1 } };
  return loose(
    hit(state, wrongHurt),
    answerStones[stone] ?? { x: state.x, z: state.z },
  );
}
