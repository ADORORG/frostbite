import { eggsPerHeart, maxHearts } from "./constants.ts";

// A heart for every fifty eggs collected. Each tick, a level gives Glitchy the hearts its eggs have earned and it has not given yet: one
// for every multiple of fifty the count of eggs has passed in it. That is up to the most hearts (a heart with no room for it is lost),
// and none once Glitchy is out of them. `eggHearts` counts those given, and `eggHeart` keeps the tick the last one came on, for the
// screen and the sounds. A level played alone counts its own eggs; in the quest the count goes on from the levels before it (`before`),
// so all the quest's eggs add up. Eggs collected by a press (a cage opened) bring their heart on the tick after.
export interface EggHearted {
  readonly eggHeart: number;
  readonly eggHearts: number;
  readonly hearts: number;
  readonly tick: number;
}

export const heartsDue = (before: number, eggs: number): number =>
  Math.floor((before + eggs) / eggsPerHeart) -
  Math.floor(before / eggsPerHeart);

export function eggHearts<State extends EggHearted>(
  state: State,
  eggs: number,
  before: number,
): State {
  const due = heartsDue(before, eggs);
  if (due <= state.eggHearts) return state;
  const hearts =
    state.hearts > 0
      ? Math.min(maxHearts, state.hearts + due - state.eggHearts)
      : state.hearts;
  return {
    ...state,
    eggHeart: hearts > state.hearts ? state.tick : state.eggHeart,
    eggHearts: due,
    hearts,
  };
}
