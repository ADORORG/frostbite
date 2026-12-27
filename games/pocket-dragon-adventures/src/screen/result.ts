import {
  bestLine,
  resultWeight,
  type ResultCard,
} from "@frostbite/game-sdk/guide";

import { byHand } from "../in-hand.ts";
import { countsOf, honorOf, purseOf } from "../page/tally.ts";
import { countOf } from "../rules/state.ts";
import { scoreOf } from "../rules/score.ts";
import type { PlayState } from "../rules/types.ts";

// The card after a run: how it ended, what it came to (eggs, shards and score; relics, clue scrolls and secret walls; the best combo, honor
// and $DUN), the best, and how to go again. The SDK draws it over the
// screen at the pixels of the display, so it stays sharp.
const colour = {
  gold: "#ffd27a",
  hatched: "#7dffb0",
  lost: "#ff7a5c",
  text: "#f4ead8",
} as const;

const headings = {
  launched: "THE LAST ROCKET FLEW INTO THE SUN",
  fainted: "YOUR DRAGON FAINTED",
  hatched: "EVERY EGG SAVED!",
  left: "QUEST LEFT",
  time: "THE TORCHES WENT OUT",
} as const;

// What there was to find, and how much of it was: only the quests that were played.
function detailsOf(state: PlayState): readonly string[] {
  const counts = countsOf(state);
  const of = (count: number, all: number): string =>
    `${String(count)}/${String(all)}`;
  const { lair } = state;
  const honour = `HONOR ${String(honorOf(counts))}  $DUN ${String(purseOf(counts))}`;
  const score = `SCORE ${String(scoreOf(state))}`;
  const depths = [
    `EGGS ${of(counts.eggs, 3)}  SHARDS ${of(counts.shards, 24)}  ${score}`,
    `RELICS ${of(counts.relics, 13)}  CLUES ${of(counts.scrolls, 6)}  SECRETS ${of(counts.secrets, 3)}`,
    `BANANAS ${of(counts.bananas, 16)}  BEST COMBO x${String(state.bestChain)}  ${honour}`,
  ];
  if (lair === null) return depths;
  const second = `COINS ${String(counts.coins)}  KEYS ${of(countOf(lair.keys), 3)}  PUMPS ${of(counts.pumps, 3)}  CORES ${of(counts.cores, 3)}  ROCKETS LOST ${String(lair.rockets)}`;
  // Straight to the Lair, there was nothing of the Depths to find.
  return state.bornAt < 0
    ? [`${score}  ${honour}`, second]
    : [...depths, second];
}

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
      ...detailsOf(state).map((text) => ({
        colour: colour.text,
        text,
        weight: resultWeight.detail,
      })),
      {
        colour: colour.gold,
        text: bestLine(best, newBest),
        weight: resultWeight.line,
      },
      {
        colour: colour.text,
        text: byHand(
          "ENTER TO GO AGAIN",
          "TAP TO GO AGAIN",
          "SPACE TO GO AGAIN",
        ),
        weight: resultWeight.prompt,
      },
    ],
  };
}
