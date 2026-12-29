import { stepInt } from "@frostbite/game-sdk/seeded";

import { fighterAt } from "../fighters.ts";
import { event, method, stip, type MatchState } from "../match/types.ts";
import { beltFor, undercardSides } from "./bookings.ts";
import { flag } from "./flags.ts";
import { markMania } from "./manias.ts";
import { assets, pay, reason } from "./shop.ts";
import { belt, booking, type Outcome, type RoadState } from "./types.ts";

// What a match, a bet and a pick are worth on the Road.

export const leverages = [1, 2, 5, 10] as const;
// Win, win with a finisher, win by submission, win inside a minute: what each pays on the stake.
export const propPays = [1, 2, 3, 3] as const;
export const stake = 100;
export const quickTicks = 1_800;
export const noBet = 16;

export const leverageOf = (bet: number): number => leverages[bet & 3] ?? 1;

// Can the player cover this bet? (No bet always can.)
export const affordable = (road: RoadState, bet: number): boolean =>
  bet === noBet ||
  (bet >= 0 && bet < noBet && road.dun >= stake * leverageOf(bet));

export const legacy = (road: RoadState): number =>
  road.clout + Math.floor((road.dun + assets(road)) / 10);

export function markLegacy(road: RoadState): void {
  const score = legacy(road);
  if (score >= 2_500) road.flags |= flag("legacy-2500");
  if (score >= 5_000) road.flags |= flag("legacy-5000");
}

// The flags a match earns while it is still going: the player's first finisher, kick-out, reversal and dive.
export function markMatch(road: RoadState, match: MatchState): void {
  const you = match.wrestlers[0];
  if (you === undefined) return;
  if (you.finishers > 0) road.flags |= flag("first-finisher");
  if (you.kickouts > 0) road.flags |= flag("kick-out");
  if (you.diveHits > 0) road.flags |= flag("high-flyer");
  if (match.events.some((code) => code === event.reversal * 16))
    road.flags |= flag("reversal");
  if (you.moons > 0) road.flags |= flag("moon-shot");
  if (you.rests > 0) road.flags |= flag("rest-in-peace");
}

function betPays(road: RoadState, match: MatchState, won: boolean): number {
  if (road.bet < 0 || road.bet === noBet) return 0;
  const prop = road.bet >> 2;
  const leverage = leverageOf(road.bet);
  const hit =
    won &&
    (prop === 0 ||
      (prop === 1 && match.finished) ||
      (prop === 2 && match.method === method.submission) ||
      (prop === 3 && match.tick <= quickTicks));
  if (!hit) return -stake * leverage;
  if (leverage === 10) road.flags |= flag("bet-10x");
  return stake * leverage * (propPays[prop] ?? 1);
}

const beltFlags: Readonly<Record<number, number>> = {
  [belt.tag]: flag("tag-champs"),
  [belt.mythic]: flag("mythic-art"),
  [belt.cold]: flag("cold-storage"),
  [belt.gas]: flag("gas-fee"),
  [belt.genesis]: flag("genesis-champion"),
};

// The end of a Road match: Clout, experience, prize money, the bet, any belt and the flags that come with them.
export function settle(road: RoadState, match: MatchState): Outcome {
  const you = match.wrestlers[0];
  const won = match.winner === 0;
  const quick = match.tick <= quickTicks;
  const untouched = (you?.downs ?? 1) === 0;
  let clout = won ? 200 : 60;
  if (won && match.finished) clout += 100;
  if (won && match.method === method.submission) clout += 100;
  if (won && quick) clout += 100;
  if (won && untouched) clout += 150;
  clout += Math.min(3, you?.kickouts ?? 0) * 50;
  const prize = won ? beltFor(road.booking) : 0;
  clout += prize === belt.genesis ? 1_500 : prize > 0 ? 500 : 0;
  if (won && road.booking === booking.street) clout += 600;
  if (won && road.booking === booking.enforcers) clout += 300;
  const bet = betPays(road, match, won);
  const purse = won ? 150 : 40;
  const payout = bet + purse;
  road.belts |= prize;
  road.flags |= beltFlags[prize] ?? 0;
  if (won && road.booking === booking.hometown)
    road.flags |= flag("golden-invite");
  if (won && road.booking === booking.street) road.flags |= flag("rug-exposed");
  if (won && road.booking === booking.enforcers)
    road.flags |= flag("enforcers-beaten");
  if (won && match.method === method.submission)
    road.flags |= flag("submission-win");
  if (won && untouched) road.flags |= flag("untouchable");
  if (won && match.tick <= 900) road.flags |= flag("quick-win");
  if (match.stip === stip.iron && (you?.falls ?? 0) >= 3)
    road.flags |= flag("iron-hattrick");
  if (won && road.street) road.flags |= flag("back-from-zero");
  if (won) road.street = false;
  markMania(road, won);
  road.clout += clout;
  road.xp += won ? 120 : 50;
  pay(road, reason.purse, purse);
  if (bet !== 0) pay(road, reason.bet, bet);
  // A lost bet that leaves less than a stake is liquidation: what is left goes, and the street until the next win.
  if (bet < 0 && road.dun < stake) {
    if (road.dun !== 0) pay(road, reason.liquidated, -road.dun);
    road.street = true;
  }
  road.momentum = 0;
  markLegacy(road);
  return {
    belt: prize,
    booking: road.booking,
    clout,
    falls: you?.falls ?? 0,
    method: match.method,
    payout,
    ticks: match.tick,
    won,
    xp: won ? 120 : 50,
  };
}

// Who wins each undercard match, by the sides' strength and a little luck; then the player's two picks are paid.
export function runUndercard(road: RoadState): void {
  const strength = (side: readonly number[]): number =>
    side.reduce(
      (sum, fighter) =>
        sum + fighterAt(fighter).stats.reduce((a, b) => a + b, 0) * 2,
      0,
    );
  road.undercard = undercardSides(road).map((sides) => {
    let best = 0;
    let bestScore = -1;
    sides.forEach((side, index) => {
      const next = stepInt(road.rng, 60);
      road.rng = next.state;
      const score = strength(side) + next.value;
      if (score > bestScore) {
        best = index;
        bestScore = score;
      }
    });
    return best;
  });
  const right = [
    road.undercard[2] === (road.picks & 1),
    road.undercard[3] === ((road.picks >> 1) & 1),
  ];
  const hits = right.filter(Boolean).length;
  if (hits > 0) pay(road, reason.picks, hits * 250);
  if (hits === 2) road.flags |= flag("picks-right");
  markLegacy(road);
}

export const level = (xp: number): number =>
  Math.min(10, 1 + Math.floor(xp / 150));

// The Commissioner's audit: enough Clout, enough experience, and proper ring gear (not the street clothes of a liquidation).
export const passes = (road: RoadState): boolean =>
  road.clout >= 900 && level(road.xp) >= 4 && !road.street;
