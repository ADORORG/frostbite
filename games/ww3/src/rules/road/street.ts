import { startState } from "@frostbite/game-sdk/seeded";

import { venue } from "../match/props.ts";
import { brawlChoice, startBrawl, venueOf } from "./brawl.ts";
import { climb, startClimb } from "./climb.ts";
import { accept, acceptChallenge } from "./contender.ts";
import { atHome, collect, upgradeHome } from "./fame.ts";
import { meditate, sleep, streetChoice } from "./flow.ts";
import {
  isPractice,
  practiceFirst,
  practiced,
  startPractice,
} from "./practice.ts";
import { spar, startSpar } from "./spar.ts";
import { phase, type RoadState } from "./types.ts";

export { brawlChoice };

// The choices made out in the town between the week's screens: practice, a spar, a brawl, a climb, the top contender's challenge, a
// meditation or a sleep. Undefined when `choice` is none of these, or the Road is not out on the street. A spar or a brawl waits for
// the first week's practice.
export function streetPick(
  road: RoadState,
  choice: number,
  draw: () => number,
): string | null | undefined {
  if (road.phase !== phase.story && road.phase !== phase.shop) return undefined;
  if (isPractice(choice)) return startPractice(road, choice, draw());
  const unpractised = road.week === 1 && !practiced(road);
  if (choice === spar)
    return unpractised ? practiceFirst : startSpar(road, startState(draw()));
  if (venueOf(choice) !== venue.ring)
    return unpractised
      ? practiceFirst
      : startBrawl(road, choice, startState(draw()));
  if (choice === collect || choice === upgradeHome) return atHome(road, choice);
  if (choice === climb) return startClimb(road, draw());
  if (choice === acceptChallenge) return accept(road);
  if (choice === meditate || choice === sleep)
    return streetChoice(road, choice);
  return undefined;
}
