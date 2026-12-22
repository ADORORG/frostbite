import {
  breathCount,
  healthyOut,
  hoardCount,
  shardCount,
} from "./constants.ts";
import {
  depthsPotions,
  allRunes,
  allTraps,
  allVines,
  crossingBraziers,
  crossingRing,
  cryptBraziers,
} from "./level.ts";
import { moteTaken } from "./plasma.ts";
import { countOf, has } from "./state.ts";
import { timeOf } from "./score.ts";
import type { PlayState } from "./types.ts";
import { shrineReady } from "./world.ts";

// The milestones, each decided by the run's state alone (so the platform can replay a run and check them). Each is earned by its own
// event: no two of them can only ever come together. Their titles and words are in the manifest; this is when each is earned.
const hatched = (state: PlayState): boolean => state.cause === "hatched";
const out = (state: PlayState): boolean => state.outAt >= 0;
// Eight minutes, in ticks, the reading left out.
const swiftTicks = 14_400;

export const milestoneRules: readonly (readonly [
  string,
  (state: PlayState) => boolean,
])[] = [
  ["first-flame", (state) => state.breathed],
  ["first-shard", (state) => state.shards !== 0],
  ["first-plasma", (state) => state.plasma > 0],
  ["first-rune", (state) => state.read !== 0],
  ["first-brazier", (state) => state.lit !== 0],
  [
    "light-the-way",
    (state) => (state.lit & crossingBraziers) === crossingBraziers,
  ],
  [
    "crossing-ring",
    (state) => crossingRing.every((index) => moteTaken(state.motes, index)),
  ],
  ["first-roll", (state) => state.rolls > 0],
  ["first-trap", (state) => state.dark !== 0],
  ["laser-dodger", (state) => state.dodgedLaser],
  ["runes-dark", (state) => state.dark === allTraps],
  ["violet-egg", (state) => has(state.eggs, 0)],
  ["potion-found", (state) => state.found !== 0],
  ["first-vine", (state) => state.burnt !== 0],
  ["vine-burner", (state) => state.burnt === allVines],
  ["crypt-lit", (state) => (state.lit & cryptBraziers) === cryptBraziers],
  ["cyan-egg", (state) => has(state.eggs, 1)],
  ["rune-scholar", (state) => state.read === allRunes],
  ["shard-dozen", (state) => countOf(state.shards) >= 12],
  ["both-potions", (state) => (state.found & depthsPotions) === depthsPotions],
  ["plasma-trail", (state) => state.plasma >= 40],
  ["supercharged", (state) => state.novas > 0],
  ["nova-blast", (state) => state.bestBlast >= 3],
  ["double-nova", (state) => state.novas >= 2],
  ["fire-breather", (state) => state.breaths >= breathCount],
  ["shrine-open", (state) => shrineReady(state) || has(state.eggs, 2)],
  ["heart-egg", (state) => has(state.eggs, 2)],
  ["all-shards", (state) => countOf(state.shards) === shardCount],
  ["first-hop", (state) => state.hops > 0],
  ["hopper", (state) => state.hoppedLava],
  ["blade-roll", (state) => state.dodgedBlade],
  ["plasma-hoard", (state) => state.plasma >= hoardCount],
  ["escaped", out],
  ["outran-it", (state) => out(state) && state.caught === 0],
  ["sure-footed", (state) => out(state) && !state.scorched],
  ["untouched", (state) => out(state) && !state.scratched && !state.scorched],
  ["healthy-escape", (state) => out(state) && state.health >= healthyOut],
  ["hatched", hatched],
  ["no-potion", (state) => hatched(state) && state.drunk === 0],
  ["swift", (state) => hatched(state) && timeOf(state) <= swiftTicks],
];

export const milestoneIds: readonly string[] = milestoneRules.map(([id]) => id);

export function earnedBy(state: PlayState): readonly string[] {
  return milestoneRules.filter(([, rule]) => rule(state)).map(([id]) => id);
}
