import { idOf } from "../fighters.ts";
import { createMatch } from "../match/create.ts";
import { venue } from "../match/props.ts";
import { matchKind, stip, type MatchState } from "../match/types.ts";
import { you } from "./bookings.ts";
import { tougher } from "./manias.ts";
import { pay, reason } from "./shop.ts";
import { phase, type RoadState } from "./types.ts";

// Brawls: a local squares up to the player wherever they meet, on the Undercity's platform or among the Mempool Arcade's cabinets, and
// the fight happens right there (see match/props.ts for the place's things in the way). One a day, either place. A win pays street
// cred (Clout), experience and a little $DUN the onlookers throw in; a loss pays a little experience. Then back where they were.

export const brawlChoice = { arcade: 31, roof: 32, subway: 30 } as const;
export const brawlPrize = { clout: 12, dun: 60, lost: 20, xp: 50 } as const;
// A private match on the roof over the penthouse: the town's heavy hitters, once a day of its own, for a bigger purse.
export const roofPrize = { clout: 25, dun: 150, lost: 30, xp: 60 } as const;
export const penthouse = 3;

const challengers: readonly (readonly string[])[] = [
  [],
  ["hard-cap-hank", "maxi-max", "dai-hard-dana", "sushi-samurai"],
  ["polly-gonn", "uni", "vee-three", "ava-ghost"],
  ["the-whale", "treasury-titan", "shhh-toshi", "block-zero"],
];

export const venueOf = (choice: number): number =>
  choice === brawlChoice.subway
    ? venue.subway
    : choice === brawlChoice.arcade
      ? venue.arcade
      : choice === brawlChoice.roof
        ? venue.roof
        : venue.ring;

// Who squares up in a place today: the same all day, never the player themself.
export function challengerOf(road: RoadState, where: number): number {
  const pool = (challengers[where] ?? []).map((id) => idOf(id));
  const at = (road.day + road.week) % Math.max(1, pool.length);
  const first = pool[at] ?? idOf("wagmi-wally");
  return first === road.fighter
    ? (pool[(at + 1) % pool.length] ?? first)
    : first;
}

export const brawledToday = (road: RoadState, where = 0): boolean =>
  where === venue.roof ? road.roofed === road.day : road.brawled === road.day;

// Starts a brawl, or says why not.
export function startBrawl(
  road: RoadState,
  choice: number,
  seed: number,
): string | null {
  const where = venueOf(choice);
  if (where === venue.roof && road.home < penthouse)
    return "the roof is the penthouse's";
  if (brawledToday(road, where)) return "brawled today already: sleep on it";
  const momentum = road.momentum;
  road.momentum = 0;
  road.match = createMatch(
    tougher(road, {
      entrants: [
        you(road, 0),
        {
          cpu: true,
          fighter: challengerOf(road, where),
          level: Math.min(4, road.week),
          team: 1,
        },
      ],
      kind: matchKind.singles,
      stip: stip.brawl,
      venue: where,
    }),
    seed,
  );
  road.momentum = momentum;
  road.resume = road.phase;
  if (where === venue.roof) road.roofed = road.day;
  else road.brawled = road.day;
  road.brawling = where;
  road.sparring = true;
  road.phase = phase.match;
  return null;
}

// The end of a brawl: the street cred and the onlookers' $DUN for a win, and back to where it was fought.
export function endBrawl(road: RoadState, match: MatchState): void {
  const won = match.winner === 0;
  const roof = road.brawling === venue.roof;
  const prize = roof ? roofPrize : brawlPrize;
  road.xp += won ? prize.xp : prize.lost;
  if (won) {
    road.clout += prize.clout;
    road.brawls |= 1 << road.brawling;
    pay(road, roof ? reason.roof : reason.brawl, prize.dun);
  }
  road.brawling = venue.ring;
  road.sparring = false;
  road.match = null;
  road.phase = road.resume === phase.shop ? phase.shop : phase.story;
}
