import { flutePieces, relicNames } from "../rules/relics.ts";
import { gifts } from "../rules/places.ts";
import { countOf, has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import type { Find } from "../script/finds.ts";

// What the dragon has found that is worth holding up close, in the order the viewer turns through it; and what is new since a moment ago.
const keyFinds = ["keyMoon", "keyDrop", "keyStar"] as const;

const giftFound = (state: PlayState, kind: "life" | "star"): boolean =>
  has(
    state.gifts,
    gifts.findIndex((gift) => gift.kind === kind),
  );

export function findsIn(state: PlayState): readonly Find[] {
  const finds: Find[] = [];
  if (state.shards !== 0) finds.push("shard");
  if (state.potions > 0) finds.push("potion");
  if (has(state.eggs, 0)) finds.push("egg0");
  if (has(state.eggs, 1)) finds.push("egg1");
  relicNames.forEach((relic, index) => {
    if (has(state.relics, index)) finds.push(relic);
  });
  if ((state.relics & flutePieces) === flutePieces) finds.push("flute");
  if (state.satchel) finds.push("satchel");
  if (giftFound(state, "star")) finds.push("star");
  if (giftFound(state, "life")) finds.push("life");
  const keys = state.lair?.keys ?? 0;
  keyFinds.forEach((key, index) => {
    if (has(keys, index)) finds.push(key);
  });
  return finds;
}

// Only the first of the shards and of the potions is held up; there are too many to stop for each.
export function newFinds(before: PlayState, after: PlayState): readonly Find[] {
  if (after.tick < before.tick) return [];
  const had = findsIn(before);
  return findsIn(after).filter((find) =>
    find === "potion"
      ? countOf(before.found) === 0 && countOf(after.found) > 0
      : !had.includes(find),
  );
}
