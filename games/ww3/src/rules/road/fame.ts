import { roadEarned } from "./flags.ts";
import { stateBadges } from "./practice.ts";
import { level } from "./settle.ts";
import { buy, homePrices, pay, reason, shopping } from "./shop.ts";
import type { RoadState } from "./types.ts";

// Fame and what it earns while you sleep. Popularity grows with skill: training, the dances mastered, the badges earned, experience, the
// Manias won and Clout. Every night's sleep, merch sells and tickets go (more the more popular), and the takings pile up at home, as much
// as the home can hold (a bigger home holds more). Collect them at home, and spend them there on the next home up.

export const collect = 33;
export const upgradeHome = 34;
export const maxPopularity = 999;

// The dances mastered: three stars on any.
const mastered = (road: RoadState): number =>
  road.moves.filter((move) => move % 4 === 3).length;

export function popularity(road: RoadState): number {
  const trained = road.boost.reduce((sum, each) => sum + each, 0);
  const badges = roadEarned(road.flags).length + stateBadges(road).length;
  return Math.min(
    maxPopularity,
    trained * 6 +
      mastered(road) * 8 +
      badges * 10 +
      level(road.xp) * 12 +
      road.mania * 40 +
      Math.floor(road.clout / 50),
  );
}

// A night's takings: merch (a fifth of popularity) and tickets (an eighth), in $DUN.
export const merchOf = (road: RoadState): number =>
  Math.floor(popularity(road) / 5);
export const ticketsOf = (road: RoadState): number =>
  Math.floor(popularity(road) / 8);

// How much the home holds before the takings stop piling up.
export const holds = (road: RoadState): number => 300 + road.home * 250;

// The night's takings, put by at home.
export function nightly(road: RoadState): void {
  road.vault = Math.min(
    holds(road),
    road.vault + merchOf(road) + ticketsOf(road),
  );
}

// At home: the takings collected, or the next home bought.
export function atHome(road: RoadState, choice: number): string | null {
  if (choice === collect) {
    if (road.vault === 0) return "nothing to collect yet";
    pay(road, reason.merch, road.vault);
    road.vault = 0;
    return null;
  }
  if (homePrices[road.home] === undefined) return "the best home already";
  return buy(road, shopping.home);
}
