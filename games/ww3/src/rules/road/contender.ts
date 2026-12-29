import { roadEarned } from "./flags.ts";
import { stateBadges } from "./practice.ts";
import { level } from "./settle.ts";
import { pay, reason } from "./shop.ts";
import type { RoadState } from "./types.ts";

// The main event is earned, not scheduled. From week five the Genesis Mania main event is off until the player is a contender: their
// power (their level, everything training and the mountain have added to their stats, and their practice at the outdoor rings) and
// their badges (the milestones earned on the Road, CAT WALK among them, two points each) add up to a contender's rating. Until then the
// town is where they get there: a spar at the outdoor rings and a climb of Mt. WAGMI each day, a night's sleep, again. Once they are, the top contender calls them out, and accepting sells the
// tickets: $DUN for every badge and for the Clout behind their name, paid the day the fight is made, and the town is papered with it.

export const acceptChallenge = 24;
export const contenderWeek = 5;
export const ratingNeeded = 34;
export const ticketBase = 400;
export const ticketPerBadge = 150;
export const ticketCap = 4_000;

export const badgesOf = (road: RoadState): number =>
  roadEarned(road.flags).length + stateBadges(road).length;
export const powerOf = (road: RoadState): number =>
  level(road.xp) +
  road.boost.reduce((sum, add) => sum + add, 0) +
  road.practice;
export const ratingOf = (road: RoadState): number =>
  powerOf(road) + 2 * badgesOf(road);

// Whether the top contender is calling the player out now (and the fight not yet made).
export const calledOut = (road: RoadState): boolean =>
  road.week >= contenderWeek &&
  road.contender === 0 &&
  ratingOf(road) >= ratingNeeded;

// What the tickets sell for, the day the fight is made.
export const ticketsFor = (road: RoadState): number =>
  Math.min(
    ticketCap,
    ticketBase + ticketPerBadge * badgesOf(road) + Math.floor(road.clout / 4),
  );

export function accept(road: RoadState): string | null {
  if (!calledOut(road)) return "the top contender has not called you out";
  road.contender = 1;
  road.tickets = ticketsFor(road);
  pay(road, reason.tickets, road.tickets);
  return null;
}

// Whether the main event is on: before week five it is not the question; after it, only once the fight is made.
export const mainEventOn = (road: RoadState): boolean =>
  road.week < contenderWeek || road.contender === 1;
