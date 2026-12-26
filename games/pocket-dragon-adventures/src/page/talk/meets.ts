import { spawn } from "../../rules/level.ts";
import type { PlayState } from "../../rules/types.ts";
import { shrineReady } from "../../rules/world.ts";
import type { HintKey } from "../../script/speech.ts";
import { close, point } from "./near.ts";

// When each of the quest's hints is due: its first words; how to walk, if it has not set off; and the gate waking up.
export const meets: Readonly<Record<HintKey, (state: PlayState) => boolean>> = {
  begin: (state) => state.tick > 75,
  shrine: (state) => shrineReady(state) && state.eggs === 0b11,
  walk: (state) => state.tick > 240 && close(state, point(spawn), 600),
};
export const hintOrder: readonly HintKey[] = ["begin", "walk", "shrine"];
