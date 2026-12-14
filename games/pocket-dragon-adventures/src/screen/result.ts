import {
  bestLine,
  resultWeight,
  type ResultCard,
} from "@frostbite/game-sdk/guide";
import { byInput } from "@frostbite/game-sdk/touch";

import { countOf } from "../rules/state.ts";
import { scoreOf } from "../rules/score.ts";
import type { PlayState } from "../rules/types.ts";

// The card after a run: how it ended, what it came to (eggs, shards, score), the best, and how to go again. The SDK draws it over the
// screen at the pixels of the display, so it stays sharp.
const colour = {
  gold: "#ffd27a",
  hatched: "#7dffb0",
  lost: "#ff7a5c",
  text: "#f4ead8",
} as const;

const headings = {
  fainted: "YOUR DRAGON FAINTED",
  hatched: "THE EGGS HATCHED!",
  left: "QUEST LEFT",
  time: "THE TORCHES WENT OUT",
} as const;

export function resultOf(
  state: PlayState,
  best: number,
  newBest: boolean,
): ResultCard {
  const won = state.cause === "hatched";
  return {
    rows: [
      {
        colour: won ? colour.hatched : colour.lost,
        text: headings[state.cause ?? "left"],
        weight: resultWeight.heading,
      },
      {
        colour: colour.text,
        text: `EGGS ${String(countOf(state.eggs))}/3  SHARDS ${String(countOf(state.shards))}/24  SCORE ${String(scoreOf(state))}`,
        weight: resultWeight.detail,
      },
      {
        colour: colour.gold,
        text: bestLine(best, newBest),
        weight: resultWeight.line,
      },
      {
        colour: colour.text,
        text: byInput("ENTER TO GO AGAIN", "TAP TO GO AGAIN"),
        weight: resultWeight.prompt,
      },
    ],
  };
}
