import { startDrill } from "./drills.ts";
import { nightly } from "./fame.ts";
import { flag } from "./flags.ts";
import { phase, type Drill, type RoadState } from "./types.ts";

// Meditation and Flow State. On the street (the week's story or the high street) the player can sit in the park and meditate: a
// breathing exercise of six slow breaths, a press of any button as each breath turns, and calm if four or more land on time with no more
// than two pressed out of rhythm. Three calm meditations make a day; sleeping at home ends the day, and a day without three breaks the
// streak. Six such days in a row earn Flow State: once a match, a shield of calm that halves what they take twice over and adds half
// again to what they give, and lifts them to their feet with a finisher ready (`match/flow.ts`).

// The street's two choices for it (clear of the high street's own numbers).
export const meditate = 20;
export const sleep = 21;
export const perDay = 3;
export const flowDays = 6;
// The breathing exercise: a breath turns every `breathEvery` ticks, `breaths` of them, a press counts within `breathWindow` ticks.
export const breathGym = 4;
export const breathEvery = 75;
export const breaths = 6;
export const breathWindow = 12;
export const breathTicks = breathEvery * (breaths + 1);
export const calmAt = 4;

export const breathAt = (at: number): number => breathEvery * (at + 1);

export function streetChoice(road: RoadState, choice: number): string | null {
  if (choice === meditate) {
    if (road.calm >= perDay) return "three today already: sleep on it";
    road.resume = road.phase;
    road.drill = startDrill(breathGym, road.day * 7 + road.calm);
    road.drill.cueAt = breathAt(0);
    road.phase = phase.meditate;
    return null;
  }
  road.streak = road.calm >= perDay ? road.streak + 1 : 0;
  road.calm = 0;
  road.day += 1;
  nightly(road);
  if (road.streak >= flowDays && road.flow === 0) {
    road.flow = 1;
    road.flags |= flag("flow-state");
  }
  return null;
}

// A press during the exercise: on a breath's turn it counts; any other time it is out of rhythm.
export function breathPress(drill: Drill): void {
  if (
    drill.at < breaths &&
    Math.abs(drill.tick - breathAt(drill.at)) <= breathWindow
  ) {
    drill.score += 1;
    drill.at += 1;
    drill.cueAt = breathAt(drill.at);
  } else drill.misses += 1;
}

export const calmFrom = (drill: Drill): boolean =>
  drill.score >= calmAt && drill.misses <= 2;

// A tick of the exercise: a breath let pass moves on, and at the end a calm meditation counts for the day.
export function breathTick(road: RoadState): void {
  const drill = road.drill;
  if (drill === null) return;
  drill.tick += 1;
  if (drill.at < breaths && drill.tick > breathAt(drill.at) + breathWindow) {
    drill.at += 1;
    drill.cueAt = breathAt(drill.at);
  }
  if (drill.tick < breathTicks) return;
  if (calmFrom(drill)) road.calm = Math.min(perDay, road.calm + 1);
  road.phase = road.resume === phase.shop ? phase.shop : phase.story;
}
