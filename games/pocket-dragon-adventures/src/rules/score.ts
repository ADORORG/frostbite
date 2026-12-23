import { parTicks } from "./constants.ts";
import { bananaCount, bananasBlasted } from "./bananas.ts";
import { worthOf } from "./guards.ts";
import { countOf } from "./state.ts";
import type { PlayState } from "./types.ts";

// How long the run has taken, but for the time spent reading: nobody is hurried over the words.
export const timeOf = (state: PlayState): number => state.tick - state.pondered;

function lairScore(state: PlayState): number {
  const { lair } = state;
  if (lair === null) return 0;
  const saved = lair.spilled
    ? Math.max(
        1_000,
        4_000 +
          Math.trunc(state.health / 2) +
          Math.trunc(Math.max(0, lair.launchAt - state.world) / 3) -
          lair.rockets * 1_000,
      )
    : 0;
  return (
    lair.toasted +
    worthOf(lair.guards) +
    (countOf(lair.keys) + lair.answered) * 300 +
    (countOf(lair.pumps) +
      countOf(lair.stones?.set ?? 0) +
      countOf(lair.cores)) *
      250 +
    saved
  );
}

// The run's score, one number the screen shows and the platform reads from a replay: a thousand for each egg, fifty a shard, forty a
// brazier lit, a hundred and fifty a rune read, thirty for each laser rune put out and each vine burnt, five for each mote of plasma,
// a hundred for each cracked wall broken, sixty for each clue scroll found, seventy-five for each relic, forty for each banana sent
// flying (and a hundred and fifty more for the whole bunch), and two hundred and fifty for the satchel of $DUN;
// fifteen hundred more for getting out; and for hatching the eggs two thousand, half the health left, and two for every second to spare
// (reading takes none). On the road, twenty for each
// coin, fifteen for each thing burnt off it and six hundred for getting to the end. Above the Depths, four hundred for the way up and a hundred for each gift. In Defu's Lair, a
// hundred for each guard toasted (ten for a banana), three hundred for each key and each riddle answered, two hundred and fifty for each
// pump stopped, stone pushed home and power core broken, and for cracking the rocket open four thousand, half the health left and ten for every second it had still
// to wait, less a thousand for each rocket that got away first.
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
    countOf(state.relics) * 75 +
    bananasBlasted(state) * 40 +
    (bananasBlasted(state) === bananaCount ? 150 : 0) +
    (state.satchel ? 250 : 0);
  const out = state.outAt >= 0 ? 1_500 : 0;
  const hatched =
    state.bornAt >= 0
      ? 2_000 +
        Math.trunc(state.bornHealth / 2) +
        Math.trunc(Math.max(0, parTicks - state.bornAt) / 15)
      : 0;
  const above = (state.climbs > 0 ? 400 : 0) + countOf(state.gifts) * 100;
  const road =
    state.chase === null
      ? 0
      : state.chase.coins * 20 +
        state.chase.burnt * 15 +
        (state.phase === "chase" ? 0 : 600);
  return found + out + hatched + above + road + lairScore(state);
}
