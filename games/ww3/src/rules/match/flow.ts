import { fullMomentum } from "../constants.ts";
import { emit, wrestlerAt } from "./shared.ts";
import { event, mode, type MatchState } from "./types.ts";

// Flow State in a match: earned by meditation on the Road, used once a match with Special while down or with nothing to grab. A shield
// of calm goes up for twelve seconds: the wrestler is back on their feet at once, a quarter of their health comes back, their momentum
// is full (the finisher is ready), what they take is quartered and what they give is half again as hard.

export const flowTicks = 360;

export function canFlow(match: MatchState, index: number): boolean {
  return wrestlerAt(match, index)?.flow === 1;
}

export function enterFlow(match: MatchState, index: number): void {
  const self = wrestlerAt(match, index);
  if (self === null || self.flow !== 1) return;
  self.flow = 2;
  self.flowing = flowTicks;
  self.health = Math.min(
    self.maxHealth,
    self.health + Math.floor(self.maxHealth / 4),
  );
  self.momentum = fullMomentum;
  if (self.mode === mode.down) {
    self.mode = mode.idle;
    self.timer = 0;
  }
  emit(match, event.flow, index);
}
