import { flag } from "./flags.ts";
import type { RoadState } from "./types.ts";

// $DUN, the Road's money, and what it buys on the hometown's high street. The Drip Shop sells five tiers of gear (chains, shades,
// logos, rings, the crown), each a point of charisma and more shine; Block Realty moves you up four times from a mattress in the gym's
// back room, each a better week's rest and more momentum to start the week with. Once a week each: a Gas Latte at the GM Café (momentum
// for the next match), a session on the Mempool Arcade's practice cabinet (experience) and a rental of TAPE-369 (Clout: the town
// watches it with you). Every $DUN in or out goes on the ledger, for the receipts.

export const gearPrices = [150, 300, 500, 800, 1_000] as const;
export const homePrices = [250, 600, 1_200, 2_500] as const;
export const startDun = 500;
export const restPerHome = 75;

export const reason = {
  arcade: 8,
  bet: 2,
  cafe: 7,
  gear: 4,
  home: 5,
  liquidated: 6,
  picks: 3,
  purse: 1,
  start: 0,
  tape: 9,
  tickets: 10,
  battle: 11,
  sponsor: 12,
  brawl: 13,
  merch: 14,
  roof: 15,
} as const;

// The weekly errands: what each costs and what it gives.
export const lattePrice = 60;
export const latteMomentum = 250;
export const arcadePrice = 100;
export const arcadeXp = 60;
export const tapePrice = 30;
export const tapeClout = 80;

// The story screen's choice that walks into the shop, and the shop's own three.
export const enterShop = 1;
export const shopping = {
  arcade: 4,
  cafe: 3,
  gear: 1,
  home: 2,
  leave: 0,
  tape: 5,
} as const;

export function pay(road: RoadState, why: number, amount: number): void {
  road.dun += amount;
  road.ledger.push(why, amount);
}

const total = (prices: readonly number[], count: number): number =>
  prices.slice(0, count).reduce((sum, price) => sum + price, 0);

// What the gear and the home cost, so spending never costs Legacy.
export const assets = (road: RoadState): number =>
  total(gearPrices, road.gear) + total(homePrices, road.home);

// A weekly errand (3 the café, 4 the arcade, 5 the tape rental): its bit in `errands`, its price and the ledger's reason.
const errandOf = (what: number): readonly [number, number, number] | null =>
  what === shopping.cafe
    ? [1, lattePrice, reason.cafe]
    : what === shopping.arcade
      ? [2, arcadePrice, reason.arcade]
      : what === shopping.tape
        ? [4, tapePrice, reason.tape]
        : null;

function errand(road: RoadState, what: number): string | null {
  const known = errandOf(what);
  if (known === null) return "nothing like that on the high street";
  const [bit, price, why] = known;
  if ((road.errands & bit) !== 0) return "once a week";
  if (road.dun < price) return "not enough $DUN";
  pay(road, why, -price);
  road.errands |= bit;
  if (what === shopping.cafe)
    road.momentum = Math.min(1_000, road.momentum + latteMomentum);
  else if (what === shopping.arcade) road.xp += arcadeXp;
  else road.clout += tapeClout;
  return null;
}

export function buy(road: RoadState, what: number): string | null {
  if (what !== shopping.gear && what !== shopping.home)
    return errand(road, what);
  const gear = what === shopping.gear;
  const price = gear ? gearPrices[road.gear] : homePrices[road.home];
  if (price === undefined) return "nothing more to buy there";
  if (road.dun < price) return "not enough $DUN";
  pay(road, gear ? reason.gear : reason.home, -price);
  if (gear) road.gear += 1;
  else road.home += 1;
  if (road.gear === gearPrices.length) road.flags |= flag("full-drip");
  if (road.home >= 3) road.flags |= flag("penthouse");
  return null;
}
