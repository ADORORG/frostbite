import { enterLair } from "./lair.ts";
import { startRun } from "./state.ts";
import type { PlayState } from "./types.ts";

// The two quests, and where a run of each begins: in the Beam Hall of the Forgotten Depths, or (for those who want only the finale) at the
// door of Defu's Lair, with a couple of potions and nothing else that would have been found on the way.
export type QuestId = "depths" | "lair";
export const questIds: readonly QuestId[] = ["depths", "lair"];

const lairPotions = 2;
export const startLair = (seed: number): PlayState =>
  enterLair({ ...startRun(seed), potions: lairPotions });

export const startOf = (quest: QuestId, seed: number): PlayState =>
  quest === "lair" ? startLair(seed) : startRun(seed);
export const settingsOf = (quest: QuestId): Readonly<Record<string, string>> =>
  quest === "lair" ? { quest } : {};
