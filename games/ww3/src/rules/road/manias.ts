import type { MatchSetup } from "../match/types.ts";
import { booking, phase, type RoadState } from "./types.ts";

// Nine Genesis Manias. Win the main event at one and the result screen offers to go again: the Road starts over at week one of the next
// Mania, keeping everything earned (stats, experience, $DUN, the home, the dances, the badges) and a veteran's point on every stat, but with the belts to win again, the
// inspection to pass again, the climbs to make again and the top contender to call you out again, against a tougher roster: every
// rival plays a little smarter and is a little stronger each Mania. Win the ninth main event for NINTH MANIA. Or retire, and the Road
// ends with the Legacy it has.

export const manias = 9;
export const goAgain = 1;
export const ninthMania = "ninth-mania";

// How much tougher a rival is at Mania `at` (0 the first): a level of smarts every third, and a point on every stat every second.
export const smarter = (at: number): number => Math.floor(at / 3);
export const stronger = (at: number): number => Math.floor(at / 2);

// Can the Road go on to another Mania: the main event just won, and not the last.
export const canGoAgain = (road: RoadState): boolean =>
  road.phase === phase.result &&
  road.week >= 5 &&
  road.booking === booking.main &&
  road.last?.won === true &&
  road.mania < manias - 1;

// The rivals in a Road match, toughened for the Mania (the player and their partner as they are).
export function tougher(road: RoadState, setup: MatchSetup): MatchSetup {
  if (road.mania === 0) return setup;
  const lift = stronger(road.mania);
  return {
    ...setup,
    entrants: setup.entrants.map((entrant) =>
      entrant.cpu && entrant.team !== 0
        ? {
            ...entrant,
            boost: [lift, lift, lift, lift, lift],
            level: entrant.level + smarter(road.mania),
          }
        : entrant,
    ),
  };
}

// On to the next Mania: week one again, with what has to be won again cleared.
export function nextMania(road: RoadState): void {
  road.mania += 1;
  // A veteran now: a point on every stat for each Mania won.
  road.boost = [
    road.boost[0] + 1,
    road.boost[1] + 1,
    road.boost[2] + 1,
    road.boost[3] + 1,
    road.boost[4] + 1,
  ];
  road.belts = 0;
  road.passed = false;
  road.contender = 0;
  road.tickets = 0;
  road.summit = 0;
  road.climbed = 0;
  road.surge = 0;
  road.picks = 0;
  road.undercard = [];
  road.last = null;
}

// The ninth main event won: noted when it is settled.
export function markMania(road: RoadState, won: boolean): void {
  if (won && road.booking === booking.main && road.mania === manias - 1)
    road.ninth = true;
}
