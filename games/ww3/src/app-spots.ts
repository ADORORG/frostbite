import { homeNames, roster } from "./roster/index.ts";
import { homes } from "./rules/fighter-types.ts";
import { venue } from "./rules/match/props.ts";
import { brawledToday, challengerOf, penthouse } from "./rules/road/brawl.ts";
import { studio } from "./rules/road/dance.ts";
import { flowDays, perDay } from "./rules/road/flow.ts";
import { phase, type RoadState } from "./rules/road/types.ts";
import { brawlWords } from "./ui/brawl.ts";
import { fameWords } from "./ui/fame.ts";
import { storeWords } from "./ui/feed-words.ts";
import { practiceWords } from "./ui/practice-words.ts";
import { climbWords, townWords } from "./ui/town-words.ts";
import { words } from "./ui/words.ts";
import { fronts, type Spot } from "./world/street.ts";

// What each spot in the hometown offers on the Road as it stands: the words on the use button and whether it can be used now; and
// the neighbours' names, and the line that says how the days and the Flow streak are going.

export const homeOf = (road: RoadState): number =>
  Math.max(
    0,
    homes.findIndex((home) => home === roster[road.fighter]?.fighter.home),
  );

// The neighbour standing at a spot (a number in the roster, -1 for nobody).
export function neighbourAt(road: RoadState, at: number): number {
  const home = homes[homeOf(road)];
  const neighbours = roster.filter(
    (w) =>
      w.fighter.tier !== "npc" &&
      w.fighter.home === home &&
      w.fighter.index !== road.fighter,
  );
  return neighbours[at]?.fighter.index ?? -1;
}
export const neighbourName = (road: RoadState, at: number): string =>
  roster[neighbourAt(road, at)]?.name ?? "";

// A local waiting to square up: their name, unless today's brawl is done or the week is on its way to a gym.
function squareUp(road: RoadState, where: number): readonly [string, boolean] {
  const roof = where === venue.roof;
  if (brawledToday(road, where))
    return [roof ? fameWords.roofToday : brawlWords.today, false];
  if (road.phase !== phase.story && road.phase !== phase.shop)
    return [brawlWords.later, false];
  const name = roster[challengerOf(road, where)]?.name ?? "";
  return [`${roof ? fameWords.roof : brawlWords.squareUp} ${name}`, true];
}

export function promptFor(
  spot: Spot | null,
  road: RoadState,
): readonly [string, boolean] | null {
  if (spot === null) return null;
  if (spot.kind === "neighbour")
    return [`${townWords.talk} ${neighbourName(road, spot.at)}`, true];
  if (spot.kind === "counter") return [townWords.counter, true];
  if (spot.kind === "tv") return [townWords.tv, true];
  if (spot.kind === "bed") return [townWords.sleep, true];
  if (spot.kind === "exit") return [townWords.out, true];
  if (spot.kind === "train") return [townWords.ride, true];
  if (spot.kind === "challenger") return squareUp(road, spot.venue);
  if (spot.kind === "roof") return squareUp(road, venue.roof);
  if (spot.kind === "takings")
    return [`${fameWords.takings} · ${String(road.vault)} $DUN`, true];
  if (spot.kind === "lift")
    return road.home >= penthouse
      ? [fameWords.liftUp, true]
      : [fameWords.liftLocked, false];
  const front = fronts[spot.at];
  if (front === undefined) return null;
  const finale = road.week >= 5;
  if (front.kind === "home")
    return front.which === homeOf(road)
      ? [townWords.goHome, true]
      : [
          `${homeNames[homes[front.which] ?? ""] ?? front.sign} · ${townWords.theirs}`,
          false,
        ];
  if (front.kind === "park" && front.which === 1)
    return road.sparred === road.day
      ? [townWords.sparredToday, false]
      : [townWords.spar, true];
  if (front.kind === "park" && front.which === 2)
    return [practiceWords.parkPrompt, true];
  if (front.kind === "park")
    return road.calm >= perDay
      ? [townWords.rested, false]
      : [
          `${townWords.meditate} · ${String(road.calm)}/${String(perDay)} ${townWords.calmToday}`,
          true,
        ];
  if (front.kind === "store") {
    const name = storeWords[front.which]?.[0] ?? front.sign;
    return road.phase === phase.gym
      ? [`${name}: ${townWords.storesShut}`, false]
      : [`${townWords.enter} ${name}`, true];
  }
  if (front.kind === "metro") return [townWords.down, true];
  if (front.kind === "trail")
    return road.summit >= 3
      ? [townWords.summitMade, false]
      : road.climbed === road.day
        ? [townWords.climbedToday, false]
        : [
            `${townWords.climb} ${String(road.summit + 1)}/3 · ${climbWords[road.summit] ?? ""}`,
            true,
          ];
  // The Dance Studio's practice is open on the street, in any week.
  if (
    front.kind === "gym" &&
    front.which === studio &&
    road.phase !== phase.gym
  )
    return [practiceWords.studioPrompt, true];
  if (front.kind === "gym")
    return finale
      ? [townWords.gymsShut, false]
      : [
          `${townWords.trainAt} ${words.gyms[front.which]?.[0] ?? front.sign}`,
          true,
        ];
  return finale ? [townWords.shuttle, true] : [townWords.shuttleLater, false];
}

// The day, today's calm and the Flow streak (or that Flow State is ready).
export function daysLine(road: RoadState): string {
  const today = `${townWords.day} ${String(road.day)} · ${townWords.calm} ${String(road.calm)}/${String(perDay)}`;
  return road.flow === 1
    ? `${today} · ${townWords.flowReady}`
    : `${today} · ${townWords.flowStreak} ${String(road.streak)}/${String(flowDays)}`;
}
