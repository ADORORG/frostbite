import { startState, stepInt } from "@frostbite/game-sdk/seeded";

import type { Drill, RoadState } from "./types.ts";

// The Dance Studio, the fourth gym: sixty-nine dances in three tiers, each eight steps long, learned on the beat. A step is a button
// pressed with the stick held one way (or let go); the easy tier is buttons alone, the middle adds left and right, the hard tier all
// four ways at a faster tempo. A lesson goes on with the last dance learned until it is mastered (three stars), then starts the next in
// the wrestler's own book. Mastered dances are signature dances: up to three of them start the Main Event with momentum and turn every
// taunt into a dance-off.

export const studio = 3;
export const danceCount = 69;
export const tierSize = 23;
export const danceSteps = 8;
export const danceWindow = 4;
export const noDirection = 8;

export const tierOf = (dance: number): number =>
  1 + Math.min(2, Math.floor(dance / tierSize));

export const beatOf = (dance: number): number =>
  tierOf(dance) === 3 ? 12 : 15;

const sticksFor: readonly (readonly number[])[] = [
  [noDirection],
  [noDirection, 0, 4],
  [noDirection, 0, 2, 4, 6],
];

// A dance's steps: each the stick times four plus the button.
export function stepsOf(dance: number): number[] {
  let rng = startState(dance * 2_654_435 + 12_345);
  const sticks = sticksFor[tierOf(dance) - 1] ?? [noDirection];
  return Array.from({ length: danceSteps }, () => {
    const stick = stepInt(rng, sticks.length);
    const button = stepInt(stick.state, 3);
    rng = button.state;
    return (sticks[stick.value] ?? noDirection) * 4 + button.value;
  });
}

// The order a wrestler learns the dances in: tier by tier, each tier begun at a place of their own.
export const bookOf = (fighter: number, at: number): number => {
  const tier = Math.min(2, Math.floor(at / tierSize));
  return tier * tierSize + ((fighter * 7 + at) % tierSize);
};

// What the next lesson teaches.
export function lessonFor(road: RoadState): number {
  const last = road.moves.at(-1);
  if (last !== undefined && (last & 3) < 3) return last >> 2;
  return bookOf(road.fighter, Math.min(danceCount - 1, road.moves.length));
}

export const mastered = (road: RoadState): number =>
  road.moves.filter((move) => (move & 3) === 3).length;

export const signatures = (road: RoadState): number =>
  Math.min(3, mastered(road));

// A lesson's stars, kept against the dance (the best it has ever gone).
export function learn(road: RoadState, dance: number, stars: number): void {
  const at = road.moves.findIndex((move) => move >> 2 === dance);
  const best = Math.max(stars, (road.moves[at] ?? 0) & 3);
  if (at < 0) road.moves.push(dance * 4 + stars);
  else road.moves[at] = dance * 4 + best;
}

// A lesson begins two beats in: `zone` is the dance, `code` its steps, `at` the step on, `cue` it (or -1 once hit) and `cueAt` its beat.
export function startLesson(drill: Drill, dance: number): void {
  drill.zone = dance;
  drill.code = stepsOf(dance);
  drill.at = 0;
  drill.cue = drill.code[0] ?? 0;
  drill.cueAt = beatOf(dance) * 2;
}

// One tick of a lesson: a beat whose window has closed unanswered is a miss, and the next step comes up.
export function lessonTick(drill: Drill): void {
  if (drill.tick <= drill.cueAt + danceWindow) return;
  if (drill.cue >= 0) drill.misses += 1;
  drill.at = (drill.at + 1) % danceSteps;
  drill.cue = drill.code[drill.at] ?? 0;
  drill.cueAt += beatOf(drill.zone);
}

export function lessonPress(drill: Drill, button: number, stick: number): void {
  const open =
    drill.cue >= 0 && Math.abs(drill.tick - drill.cueAt) <= danceWindow;
  if (open && button === (drill.cue & 3) && stick === drill.cue >> 2) {
    drill.score += 1;
    drill.cue = -1;
  } else drill.misses += 1;
}
