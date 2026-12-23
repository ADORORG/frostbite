import { about } from "../rules/guards.ts";
import { gifts, type Gift } from "../rules/places.ts";
import { type Item, zoneAt } from "../rules/road.ts";
import { countOf, has } from "../rules/state.ts";
import type { Chase, Lair, PlayState } from "../rules/types.ts";

// What has just happened in the secret garden and the second quest, for a sound and a word or two: what the kart ran over, picked up or
// burnt; guards sent home, lamps, keys, answers, pumps, stones and cores; the garden's gifts; a lift, a launch.
export type SecondNews =
  | "answer"
  | "boost"
  | "box"
  | "burnt"
  | "can"
  | "coin"
  | "core"
  | "crash"
  | "freed"
  | "garden"
  | "placed"
  | "gift"
  | "key"
  | "lamp"
  | "lampsOut"
  | "life"
  | "mend"
  | "pump"
  | "rocketOut"
  | "roof"
  | "shield"
  | "skid"
  | "spin"
  | "star"
  | "thunder"
  | "wrong";

const met: Readonly<Partial<Record<Item, SecondNews>>> = {
  boost: "boost",
  box: "box",
  coin: "coin",
  diesel: "can",
  heart: "mend",
  shield: "shield",
};
const given: Readonly<Record<Gift, SecondNews>> = {
  chest: "gift",
  life: "life",
  plasma: "gift",
  potion: "gift",
  star: "star",
};

function road(before: Chase, now: Chase, state: PlayState): SecondNews[] {
  const news: SecondNews[] = [];
  if (now.gone !== before.gone)
    now.course.items.forEach((item, k) => {
      if (before.gone[k] !== 0 || now.gone[k] === 0) return;
      const what = (now.gone[k] ?? 0) < 0 ? "burnt" : met[item.kind];
      if (what !== undefined) news.push(what);
    });
  if (now.boost > before.boost && !news.includes("boost")) news.push("boost");
  if (now.spins > before.spins) news.push("spin");
  else if (now.spin > before.spin) news.push("crash");
  if (now.slip > before.slip) news.push("skid");
  if (now.speed < before.speed - 200 && now.spin === 0) news.push("crash");
  const weather = now.course.weathers[zoneAt(now.s)];
  if ((weather === "rain" || weather === "hail") && state.tick % 260 === 40)
    news.push("thunder");
  return news;
}

function lairNews(before: Lair, now: Lair, state: PlayState): SecondNews[] {
  const news: SecondNews[] = [];
  const freed = (lair: Lair): number =>
    lair.guards.filter((guard) => !about(guard)).length;
  if (before.stage === now.stage && freed(now) > freed(before))
    news.push("freed");
  if (countOf(now.keys) > countOf(before.keys)) news.push("key");
  if (countOf(now.lamps) > countOf(before.lamps)) news.push("lamp");
  if (now.lamps === 0 && before.lamps !== 0) news.push("lampsOut");
  if (now.answered > before.answered) news.push("answer");
  else if (
    now.stage === 1 &&
    before.stage === 1 &&
    now.guards.length > before.guards.length
  )
    news.push("wrong");
  if (countOf(now.pumps) > countOf(before.pumps)) news.push("pump");
  if (countOf(now.stones?.set ?? 0) > countOf(before.stones?.set ?? 0))
    news.push("placed");
  if (countOf(now.cores) > countOf(before.cores)) news.push("core");
  if (now.rockets > before.rockets) news.push("rocketOut");
  if (now.stage === 3 && before.stage === 3) {
    const share = (lair: Lair, world: number): number =>
      (world - lair.at) / Math.max(1, lair.launchAt - lair.at);
    if (
      share(now, state.world) >= 0.75 &&
      share(before, state.world - 1) < 0.75
    )
      news.push("roof");
  }
  return news;
}

export function secondNews(
  before: PlayState,
  after: PlayState,
): readonly SecondNews[] {
  const news: SecondNews[] = [];
  gifts.forEach(({ kind }, index) => {
    if (has(after.gifts, index) && !has(before.gifts, index))
      news.push(given[kind]);
  });
  if (after.aloft && !before.aloft) news.push("garden");
  if (before.phase === "chase" && before.chase !== null && after.chase !== null)
    news.push(...road(before.chase, after.chase, after));
  if (before.lair !== null && after.lair !== null && after.phase === "lair")
    news.push(...lairNews(before.lair, after.lair, after));
  return news;
}
