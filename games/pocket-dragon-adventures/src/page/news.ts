import { type Ground, groundAt, stepped } from "../ground.ts";
import { aftershock } from "../quakes.ts";
import { novaCost } from "../rules/constants.ts";
import { bananaCount, bananasBlasted } from "../rules/bananas.ts";
import { crossingBraziers } from "../rules/level.ts";
import { type Moment, momentOf } from "../rules/moments.ts";
import { plasmaLeft } from "../rules/plasma.ts";
import { countOf, has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { shrineOpen, sanctumOpen } from "../rules/world.ts";
import type { SkillName, ToastKey } from "../script/lines.ts";
import { skillLevel, skillNames } from "./skills.ts";

// What just happened in the run, worked out by comparing the state before and after some ticks: the page turns each piece of news into a
// toast, a sound (a footstep's by the ground underfoot), or (for a rune stone or a clue scroll) its clue. The rules keep no news of
// their own; this is only for the page.
export type News =
  | { readonly kind: ToastKey }
  | { readonly kind: "rune"; readonly index: number }
  | { readonly kind: "scroll"; readonly index: number }
  | { readonly kind: "relic"; readonly index: number }
  | { readonly kind: "banana" }
  | { readonly kind: "bunch" }
  | { readonly kind: "satchel" }
  | { readonly kind: "moment"; readonly moment: Moment }
  | { readonly kind: "step"; readonly ground: Ground }
  | { readonly kind: "combo"; readonly chain: number }
  | {
      readonly kind: "skill";
      readonly skill: SkillName;
      readonly level: number;
    }
  | { readonly kind: "aftershock" }
  | { readonly kind: "plasma" }
  | { readonly kind: "hatched" };

const gained = (before: number, after: number): boolean =>
  countOf(after) > countOf(before);

export function newsOf(before: PlayState, after: PlayState): readonly News[] {
  const news: News[] = [];
  if (after.combos > before.combos)
    news.push({ chain: after.lastChain, kind: "combo" });
  for (const skill of skillNames) {
    const level = skillLevel(after, skill);
    if (level > skillLevel(before, skill))
      news.push({ kind: "skill", level, skill });
  }
  if (stepped(before, after))
    news.push({ ground: groundAt(after.x, after.z), kind: "step" });
  for (let index = 0; index < 6; index += 1)
    if (has(after.scrolls, index) && !has(before.scrolls, index))
      news.push({ index, kind: "scroll" });
  for (let index = 0; index < 13; index += 1)
    if (has(after.relics, index) && !has(before.relics, index))
      news.push({ index, kind: "relic" });
  const moment = momentOf(after);
  if (
    moment !== "none" &&
    (moment !== momentOf(before) || after.momentAt !== before.momentAt)
  )
    news.push({ kind: "moment", moment });
  if (aftershock(before, after) !== null) news.push({ kind: "aftershock" });
  if (gained(before.broken, after.broken)) news.push({ kind: "wall" });
  const blasted = bananasBlasted(after);
  if (blasted > bananasBlasted(before)) {
    news.push({ kind: "banana" });
    if (blasted === bananaCount) news.push({ kind: "bunch" });
  }
  if (after.satchel && !before.satchel) news.push({ kind: "satchel" });
  if (gained(before.lit, after.lit)) {
    const crossing =
      (after.lit & crossingBraziers) === crossingBraziers &&
      (before.lit & crossingBraziers) !== crossingBraziers;
    news.push({ kind: crossing ? "crossing" : "brazier" });
  }
  for (let index = 0; index < 3; index += 1)
    if (has(after.read, index) && !has(before.read, index))
      news.push({ index, kind: "rune" });
  if (gained(before.eggs & 0b11, after.eggs & 0b11)) news.push({ kind: "egg" });
  if (has(after.eggs, 2) && !has(before.eggs, 2)) news.push({ kind: "heart" });
  if (gained(before.shards, after.shards)) news.push({ kind: "shard" });
  if (after.plasma > before.plasma) {
    const ready =
      plasmaLeft(after) >= novaCost && plasmaLeft(before) < novaCost;
    news.push({ kind: ready ? "charged" : "plasma" });
  }
  if (after.novas > before.novas) news.push({ kind: "nova" });
  if (gained(before.found, after.found)) news.push({ kind: "potion" });
  if (after.drunk > before.drunk) news.push({ kind: "drink" });
  if (gained(before.burnt, after.burnt)) news.push({ kind: "vine" });
  if (gained(before.dark, after.dark)) news.push({ kind: "trap" });
  if (sanctumOpen(after) && !sanctumOpen(before))
    news.push({ kind: "portcullis" });
  if (shrineOpen(after) && !shrineOpen(before)) news.push({ kind: "gate" });
  if (after.lastHurt !== before.lastHurt && after.lastHurt >= 0)
    news.push({ kind: "hurt" });
  if (after.phase === "out" && before.phase === "escape")
    news.push({ kind: "out" });
  if (after.ended && !before.ended) {
    if (after.cause === "hatched") news.push({ kind: "hatched" });
    else if (after.cause === "fainted") news.push({ kind: "fainted" });
    else if (after.cause === "time") news.push({ kind: "time" });
  }
  return news;
}
