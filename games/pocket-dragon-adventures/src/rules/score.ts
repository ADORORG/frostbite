import { maxTicks } from "./constants.ts";
import { countOf } from "./state.ts";
import type { PlayState } from "./types.ts";

// The run's score, one number the screen shows and the platform reads from a replay: a thousand for each egg, fifty a shard, forty a
// brazier lit, a hundred and fifty a rune read, thirty for each laser rune put out and each vine burnt, five for each mote of plasma,
// a hundred for each cracked wall broken, sixty for each clue scroll found and seventy-five for each relic;
// fifteen hundred more for getting out; and for hatching the eggs two thousand, half the health left, and two for every second to spare.
export function scoreOf(state: PlayState): number {
  const found =
    countOf(state.eggs) * 1_000 +
    countOf(state.shards) * 50 +
    countOf(state.lit) * 40 +
    countOf(state.read) * 150 +
    countOf(state.dark) * 30 +
    countOf(state.burnt) * 30 +
    state.plasma * 5 +
    countOf(state.broken) * 100 +
    countOf(state.scrolls) * 60 +
    countOf(state.relics) * 75;
  const out = state.outAt >= 0 ? 1_500 : 0;
  const hatched =
    state.cause === "hatched"
      ? 2_000 +
        Math.trunc(state.health / 2) +
        Math.trunc(Math.max(0, maxTicks - state.tick) / 15)
      : 0;
  return found + out + hatched;
}
