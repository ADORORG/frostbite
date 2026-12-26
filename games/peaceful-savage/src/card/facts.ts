import type { EmblemName, Metal } from "@frostbite/game-sdk/emblems";

import { type HeroId, ticksPerSecond } from "../rules/constants.ts";
import type { PlayState } from "../rules/types.ts";
import type { CardWords } from "../script/cards.ts";
import { type Grade, gradeOf } from "./grade.ts";

// What a card is of: the moment it was won in, whose card it is, and how the run stood then.
export interface CardFacts {
  // How much of the house has its colour back, in hundredths.
  readonly colour: number;
  // The final score and rank, on the cards of the lit tree.
  readonly grade: Grade | null;
  readonly healed: number;
  readonly level: number;
  // Whose picture is on it, standing out of its frame; null for a card of the whole family, which is the photograph itself.
  readonly hero: HeroId | null;
  readonly lead: HeroId | null;
  readonly score: number;
  readonly seconds: number;
  // The run it was won in.
  readonly seed: number;
  readonly threads: number;
  readonly words: CardWords;
}

export const factsOf = (state: PlayState, words: CardWords): CardFacts => ({
  colour: Math.round(
    state.colour.reduce((sum, one) => sum + one, 0) /
      Math.max(1, state.colour.length),
  ),
  grade: state.cause === "lit" ? gradeOf(state) : null,
  healed: state.greys.filter((grey) => grey.healed).length,
  hero: words.hero === undefined ? state.lead : words.hero,
  lead: state.lead,
  level: state.level,
  score: state.score,
  seconds: Math.floor(state.tick / ticksPerSecond),
  seed: state.seed,
  threads: state.greys.filter((grey) => grey.thread).length,
  words,
});

// The emblem and the metal of each card.
const marks: Readonly<Record<string, readonly [EmblemName, Metal]>> = {
  ali: ["people", "silver"],
  drawer: ["box", "ice"],
  flight: ["star", "iris"],
  garden: ["leaf", "gold"],
  heerah: ["people", "silver"],
  jackets: ["shield", "gold"],
  kai: ["people", "silver"],
  "made-ali": ["chest", "gold"],
  "made-heerah": ["wave", "gold"],
  "made-kai": ["diamond", "gold"],
  "made-zora": ["butterfly", "gold"],
  show: ["heart", "iris"],
  sparky: ["flame", "gold"],
  tower: ["mountain", "gold"],
  tree: ["crown", "iris"],
  zora: ["people", "silver"],
};
// The set, in the order it is numbered.
export const setOf: readonly string[] = Object.keys(marks);
export const markOf = (id: string): readonly [EmblemName, Metal] =>
  marks[id] ?? ["star", "gold"];
