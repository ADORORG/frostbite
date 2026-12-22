import { shards } from "./rules/level.ts";
import { depthsShards } from "./rules/loft.ts";
import { countOf, has } from "./rules/state.ts";
import type { PlayState } from "./rules/types.ts";

// The shards still to be had from where the dragon is now: in the Depths, all but the two that lie down the Fire Run; in the escape, those
// still ahead of it. When only a few are left they are made easy to find: tall lights that show through the walls, and big on the map.
export const shardHere = (state: PlayState, index: number): boolean => {
  if (has(state.shards, index)) return false;
  if (state.phase === "explore") return has(depthsShards, index);
  const x = shards[index]?.x ?? 0;
  return (
    state.phase === "escape" && !has(depthsShards, index) && x < state.x + 1_500
  );
};
export const shardsLeft = (state: PlayState): number =>
  shards.filter((_, index) => shardHere(state, index)).length;
const few = 6;
export const lastFew = (state: PlayState): boolean => shardsLeft(state) <= few;
// How many of the Depths' own it has.
export const depthsHeld = (state: PlayState): number =>
  countOf(state.shards & depthsShards);
