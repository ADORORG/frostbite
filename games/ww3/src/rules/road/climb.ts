import { startDrill } from "./drills.ts";
import { phase, type Drill, type RoadState } from "./types.ts";

// The WAGMI mountain, a quest in three climbs, one a day: up the trail to the summit and back down to the trailhead before time runs out,
// holding the stick up the mountain on the way up and down it on the way down. The first climb carries a gold block (slow and steady);
// the second drags three huge chains (each Grapple heaves them, and they stop you dead once the heave runs out); the third is against the
// clock, reaching six checkmarks each before its time. Each climb made raises a stat past what the gyms allow (Power, then Toughness,
// then Speed), and the third makes the summit: momentum and experience on top. A climber who is failing (who can no longer make it in
// time at their own pace, or is behind a checkmark) can power up once a climb with Special: for five seconds their pace doubles and the
// chains cannot stop them, to finish strong.

export const climb = 23;
export const climbGym = 5;
export const climbTicks = 1_350;
// The trail: 0 at the trailhead, 1000 at the summit, 2000 back at the trailhead.
export const trail = 2_000;
export const summit = 1_000;
// How far a tick of climbing takes you, by stage (the gold block, the chains, the race).
export const pace = [2, 3, 4] as const;
export const heaveTicks = 20;
export const checkmarks = [333, 667, 1_000, 1_333, 1_667, 2_000] as const;
// A checkmark's time: where it is at the race's pace, with a third again to spare.
export const checkmarkTick = (at: number): number =>
  Math.floor((at / 4) * 1.35);
// Which stat each climb raises, and how far a climb can take it.
export const climbStat = [0, 3, 1] as const;
export const climbCap = 5;
// The power-up: how long it lasts (ticks), and the button.
export const surgeTicks = 150;
export const surgeButton = 2;

const stageOf = (drill: Drill): number => drill.zone;

// Starts the day's climb (the next one the player has not made), or says why not.
export function startClimb(road: RoadState, seed: number): string | null {
  if (road.summit >= 3) return "the summit is made";
  if (road.climbed === road.day) return "climbed today already: sleep on it";
  const drill = startDrill(climbGym, seed);
  drill.zone = road.summit;
  drill.at = 0;
  drill.cue = 0;
  drill.cueAt = 0;
  drill.code = [];
  road.drill = drill;
  road.resume = road.phase;
  road.climbed = road.day;
  road.surge = 0;
  road.phase = phase.climb;
  return null;
}

// Whether the climber is failing: at their own pace they can no longer be back at the trailhead in time, or on the race the next
// checkmark's time is closer than it is.
export function failing(drill: Drill): boolean {
  const left = climbTicks - drill.tick;
  const pace0 = pace[stageOf(drill)] ?? 2;
  if (drill.at + left * pace0 < trail) return true;
  const mark = checkmarks[drill.cueAt];
  return (
    stageOf(drill) === 2 &&
    mark !== undefined &&
    drill.at + (checkmarkTick(mark) - drill.tick) * pace0 < mark
  );
}

// A press on the trail: Grapple heaves the chains on the second climb; Special powers up a failing climber, once a climb.
export function climbPress(
  road: RoadState,
  drill: Drill,
  button: number,
): void {
  if (stageOf(drill) === 1 && button === 1) drill.cue = heaveTicks;
  if (button === surgeButton && road.surge === 0 && failing(drill))
    road.surge = surgeTicks;
}

// Whether the stick points along the trail the way it goes: up the mountain to the summit, down it after.
const along = (drill: Drill, stick: number): boolean =>
  drill.at < summit
    ? stick === 1 || stick === 2 || stick === 3
    : stick === 5 || stick === 6 || stick === 7;

// Whether a climb made it: back at the trailhead in time, and on the race every checkmark in time.
export const madeIt = (drill: Drill): boolean =>
  drill.at >= trail && (stageOf(drill) < 2 || drill.misses === 0);

export function climbTick(road: RoadState): void {
  const drill = road.drill;
  if (drill === null) return;
  drill.tick += 1;
  const stage = stageOf(drill);
  const surging = road.surge > 0;
  const chained = stage === 1 && drill.cue <= 0 && !surging;
  if (drill.cue > 0) drill.cue -= 1;
  if (surging) road.surge = road.surge === 1 ? -1 : road.surge - 1;
  if (along(drill, road.stick) && !chained)
    drill.at = Math.min(
      trail,
      drill.at + (pace[stage] ?? 2) * (surging ? 2 : 1),
    );
  if (stage === 2)
    while (drill.cueAt < checkmarks.length) {
      const mark = checkmarks[drill.cueAt] ?? trail;
      if (drill.at >= mark) drill.score += 1;
      else if (drill.tick > checkmarkTick(mark)) drill.misses += 1;
      else break;
      // Each checkmark's outcome in turn: 1 made, 0 missed.
      drill.code.push(drill.at >= mark ? 1 : 0);
      drill.cueAt += 1;
    }
  if (drill.at < trail && drill.tick < climbTicks) return;
  if (madeIt(drill)) {
    const stat = climbStat[stage] ?? 0;
    road.boost[stat] = Math.max(
      road.boost[stat] ?? 0,
      Math.min(climbCap, (road.boost[stat] ?? 0) + 1),
    );
    road.summit += 1;
    road.xp += 40;
    if (road.summit === 3) {
      road.momentum = Math.min(1_000, road.momentum + 400);
      road.xp += 100;
    }
  }
  road.phase = road.resume === phase.shop ? phase.shop : phase.story;
}
