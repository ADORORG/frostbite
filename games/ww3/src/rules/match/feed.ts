import { stepInt } from "@frostbite/game-sdk/seeded";

import { centres } from "../arena.ts";
import { emit } from "./shared.ts";
import {
  event,
  item,
  itemCount,
  news,
  stip,
  type MatchState,
} from "./types.ts";

// The live feed on the big screens: a market index that wanders and swings with the headlines, and the headlines themselves, each
// dropping its power-ups into one of the rings. It draws from its own generator, so the news never changes the wrestling's luck.

export const startPrice = 10_000;
export const firstNews = 360;
export const newsGap = 420;
export const newsSpread = 241;
export const itemLife = 900;
export const maxItems = 5;
export const haltTicks = 180;

// How often each headline breaks (out of 16), what it does to the market's drift, and what it drops (-1 is a mystery crate).
const weights = [3, 3, 2, 2, 2, 2, 1, 1] as const;
const swings = [20, -25, -18, 8, -40, 4, 6, 0] as const;
const drops: readonly (readonly number[])[] = [
  [item.green, item.green],
  [item.red, item.tears],
  [item.coffin],
  [item.diamond],
  [item.rug],
  [-1, -1],
  [],
  [],
];

function draw(match: MatchState, below: number): number {
  const next = stepInt(match.feed, Math.max(1, below));
  match.feed = next.state;
  return next.value;
}

function headline(match: MatchState): number {
  let pick = draw(match, 16);
  for (let kind = 0; kind < weights.length; kind += 1) {
    pick -= weights[kind] ?? 0;
    if (pick < 0) return kind;
  }
  return news.pump;
}

// A power-up on a ring's floor, well inside the ropes.
function drop(match: MatchState, kind: number): void {
  const ring = draw(match, centres.length);
  const [cx, cz] = centres[match.stip === stip.brawl ? 0 : ring] ?? [0, 0];
  const x = cx + draw(match, 3_001) - 1_500;
  const z = cz + draw(match, 3_001) - 1_500;
  if (match.items.length >= maxItems) match.items.shift();
  match.items.push({ kind, until: match.tick + itemLife, x, z });
}

export function breaking(match: MatchState, kind: number): void {
  match.news = kind;
  match.newsAt = match.tick;
  match.trend = swings[kind] ?? 0;
  emit(match, event.news + kind, 0);
  for (const each of drops[kind] ?? [])
    drop(match, each >= 0 ? each : draw(match, itemCount));
  if (kind === news.halving)
    for (const wrestler of match.wrestlers)
      wrestler.momentum = Math.floor(wrestler.momentum / 2);
  if (kind === news.halt)
    match.outage = Math.max(match.outage, match.tick + haltTicks);
}

// One tick of the feed: the index moves, old power-ups fade, and on its tick the next headline breaks.
export function feedTick(match: MatchState): void {
  match.price = Math.max(
    1_000,
    match.price + match.trend + draw(match, 41) - 20,
  );
  if (match.tick % 30 === 0) match.trend = Math.trunc((match.trend * 4) / 5);
  match.items = match.items.filter(({ until }) => until > match.tick);
  if (match.tick < match.nextNews) return;
  breaking(match, headline(match));
  match.nextNews = match.tick + newsGap + draw(match, newsSpread);
}
