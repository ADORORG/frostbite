import type { PlayState } from "../../rules/types.ts";
import {
  clueFinds,
  type Find,
  madeBy,
  madeFinds,
  relicFinds,
} from "../../script/finds.ts";

// What the lead carries, worked out from the run: the backpack holds nothing of its own, so a replay fills it the same way.
export const relicsIn = (state: PlayState): readonly Find[] =>
  relicFinds.filter((_, index) => state.relicsTaken[index] === true);

export const cluesIn = (state: PlayState): readonly Find[] =>
  clueFinds.filter((_, index) => state.cluesTaken[index] === true);

export const treasuresIn = (state: PlayState): readonly Find[] => [
  ...(state.deck ? (["deck"] as const) : []),
  ...(state.threads > 0 && !state.jackets ? (["thread"] as const) : []),
  ...(state.jackets ? (["jacket"] as const) : []),
  ...madeFinds.filter((made) => state.made.includes(madeBy[made])),
];

export const packed = (state: PlayState): readonly Find[] => [
  ...treasuresIn(state),
  ...relicsIn(state),
  ...cluesIn(state),
];

// Everything there is to find.
export const treasures: readonly Find[] = [
  "deck",
  "thread",
  "jacket",
  ...madeFinds,
];
