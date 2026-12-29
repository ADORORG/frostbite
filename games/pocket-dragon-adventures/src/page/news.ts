import { type Ground, groundAt, stepped } from "../ground.ts";
import { aftershock } from "../quakes.ts";
import { novaCost, snareFall } from "../rules/constants.ts";
import { bananaCount, bananasBlasted } from "../rules/bananas.ts";
import { crossingBraziers } from "../rules/level.ts";
import { type Moment, momentOf } from "../rules/moments.ts";
import { plasmaLeft } from "../rules/plasma.ts";
import { sprung } from "../rules/snare.ts";
import { mayFeel, skillsOf } from "../rules/strength.ts";
import { countOf, has } from "../rules/state.ts";
import type { PlayState } from "../rules/types.ts";
import { cryptLit, shrineOpen } from "../rules/world.ts";
import type { SkillName, ToastKey } from "../script/lines.ts";
import { type SecondNews, secondNews } from "./second-news.ts";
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
  | { readonly kind: "landed"; readonly ground: Ground }
  | { readonly kind: "combo"; readonly chain: number }
  | {
      readonly kind: "skill";
      readonly skill: SkillName;
      readonly level: number;
    }
  | { readonly kind: "aftershock" }
  | { readonly kind: "plasma" }
  | { readonly kind: "chain" }
  | { readonly kind: "fell" }
  | { readonly kind: "hatched" }
  | { readonly kind: "second"; readonly what: SecondNews };

// How far down the sanctum's gate has come: 0 up, 1 to 3 as each jerk of it begins, 4 slammed (and 0 again once smashed).
const jerksOf = (state: PlayState): number => {
  if (state.gateBlown || !sprung(state)) return 0;
  return Math.min(
    4,
    1 + Math.trunc(((state.world - state.snareAt) * 3) / snareFall),
  );
};

const gained = (before: number, after: number): boolean =>
  countOf(after) > countOf(before);

export function newsOf(before: PlayState, after: PlayState): readonly News[] {
  const news: News[] = secondNews(before, after).map((what) => ({
    kind: "second",
    what,
  }));
  if (after.combos > before.combos)
    news.push({ chain: after.lastChain, kind: "combo" });
  // Where it stops to feel a skill grow, that says it.
  const felt =
    mayFeel(after) &&
    skillsOf(after).some((level, k) => level > (skillsOf(before)[k] ?? 0));
  for (const skill of felt ? [] : skillNames) {
    const level = skillLevel(after, skill);
    if (level > skillLevel(before, skill))
      news.push({ kind: "skill", level, skill });
  }
  if (stepped(before, after))
    news.push({ ground: groundAt(after.x, after.z), kind: "step" });
  // Down from a hop, or rolling into a puddle.
  const ground = groundAt(after.x, after.z);
  if (
    (before.airborne > 0 && after.airborne === 0 && after.falling === 0) ||
    (after.rolling > 0 &&
      ground === "water" &&
      groundAt(before.x, before.z) !== "water")
  )
    news.push({ ground, kind: "landed" });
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
  if (cryptLit(after) && !cryptLit(before)) news.push({ kind: "portcullis" });
  // The snare: the gate starting down, each jerk of its chain, its slam, and its smashing; and the floor going from under the dragon.
  const dropped = jerksOf(after);
  if (dropped > jerksOf(before))
    news.push({
      kind: dropped === 1 ? "snare" : dropped < 4 ? "chain" : "slam",
    });
  if (after.gateBlown && !before.gateBlown) news.push({ kind: "smashed" });
  if (after.falls > before.falls) news.push({ kind: "fell" });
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
