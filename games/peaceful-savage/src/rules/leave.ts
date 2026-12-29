import { refuse } from "@frostbite/game-sdk/run-inputs";
import type { Stepped } from "@frostbite/game-sdk/run-record";

import type { PlayState } from "./types.ts";

// Nobody is held in a moment they do not want: the lead may walk away from any of them, and it waits as it was. Only on the hill, once the
// giant snake is awake, does the family see it through.
export function leave(state: PlayState): Stepped<PlayState> {
  if (state.moment === null) return refuse("no moment is going");
  if (state.moment.kind === "finale")
    return refuse("the family sees this one through");
  return { ok: true, state: { ...state, moment: null } };
}
