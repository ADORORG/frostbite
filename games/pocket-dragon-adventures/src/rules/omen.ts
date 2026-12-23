import { bananaCount, bananasBlasted } from "./bananas.ts";
import { fluteWhole } from "./relics.ts";
import type { PlayState } from "./types.ts";

// The secret above the Depths, before it is opened: what it takes, and the scene that shows where it is. That plays as the last shard that can
// be had before the escape is picked up, and once more when the rest of what it takes is there too, if it was not.
export const depthsShards = 0x3f_ffff;
const shardsAll = (state: PlayState): boolean =>
  state.phase === "explore" &&
  !state.vault &&
  (state.shards & depthsShards) === depthsShards;

// Whether the dragon has all it takes: from then on it says so, the flute glows, and playing it opens the way.
export const vaultDue = (state: PlayState): boolean =>
  shardsAll(state) &&
  bananasBlasted(state) === bananaCount &&
  fluteWhole(state);

// Which of the two has been seen, among the moments played (those bits are nobody else's).
const shown = 1 << 20;
const promised = 1 << 21;
export const omenDue = (state: PlayState): boolean =>
  shardsAll(state) &&
  ((state.played & shown) === 0 ||
    ((state.played & promised) === 0 && vaultDue(state)));
export const omenSeen = (state: PlayState): number =>
  state.played | shown | (vaultDue(state) ? promised : 0);
// Whether the ceiling is stirring: from the first time it is shown until it comes down.
export const stirring = (state: PlayState): boolean =>
  shardsAll(state) && (state.played & shown) !== 0;
