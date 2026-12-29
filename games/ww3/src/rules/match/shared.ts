import { stepInt } from "@frostbite/game-sdk/seeded";

import { distanceSquared } from "../geometry.ts";
import { mode, type MatchState, type Wrestler } from "./types.ts";

// Small things every part of a match uses.

export function emit(match: MatchState, code: number, who: number): void {
  match.events.push(code * 16 + who);
}

// A whole number in [0, below) from the match's own generator.
export function roll(match: MatchState, below: number): number {
  const next = stepInt(match.rng, Math.max(1, below));
  match.rng = next.state;
  return next.value;
}

export function wrestlerAt(match: MatchState, index: number): Wrestler | null {
  return match.wrestlers[index] ?? null;
}

export const isOut = (wrestler: Wrestler): boolean =>
  wrestler.mode === mode.out;

// On their feet and free to be grabbed or hit.
export const isStanding = (wrestler: Wrestler): boolean =>
  wrestler.mode === mode.idle ||
  wrestler.mode === mode.strike ||
  wrestler.mode === mode.stagger ||
  wrestler.mode === mode.taunt ||
  wrestler.mode === mode.celebrate;

export const isDown = (wrestler: Wrestler): boolean =>
  wrestler.mode === mode.down;

// Free to act on a button press.
export const isFree = (wrestler: Wrestler): boolean =>
  wrestler.mode === mode.idle;

export const rivals = (a: Wrestler, b: Wrestler): boolean =>
  a.team !== b.team && !isOut(a) && !isOut(b);

export const apart = (a: Wrestler, b: Wrestler): number =>
  distanceSquared(a.x, a.z, b.x, b.z);

// The nearest rival of `index` that `accept` allows, or -1.
export function nearestRival(
  match: MatchState,
  index: number,
  accept: (other: Wrestler) => boolean = () => true,
): number {
  const self = wrestlerAt(match, index);
  if (self === null) return -1;
  let best = -1;
  let bestDistance = Number.MAX_SAFE_INTEGER;
  match.wrestlers.forEach((other, at) => {
    if (at === index || !rivals(self, other) || !accept(other)) return;
    const distance = apart(self, other);
    if (distance < bestDistance) {
      best = at;
      bestDistance = distance;
    }
  });
  return best;
}

export function gainMomentum(wrestler: Wrestler, amount: number): void {
  wrestler.momentum = Math.max(0, Math.min(1_000, wrestler.momentum + amount));
}

export function spend(wrestler: Wrestler, stamina: number): void {
  wrestler.stamina = Math.max(0, wrestler.stamina - stamina);
}

// Lets go of whoever a wrestler is tangled with, and sets them both to a new mode.
export function release(
  wrestler: Wrestler,
  next: Wrestler["mode"],
  timer: number,
): void {
  wrestler.mode = next;
  wrestler.timer = timer;
  wrestler.other = -1;
  wrestler.move = -1;
  wrestler.finishing = false;
  wrestler.count = 0;
  wrestler.pressure = 0;
  wrestler.escape = 0;
  wrestler.running = false;
  wrestler.held = 0;
}

// How many teams still have someone in the match.
export function teamsLeft(match: MatchState): readonly number[] {
  return [
    ...new Set(
      match.wrestlers.filter((each) => !isOut(each)).map(({ team }) => team),
    ),
  ].sort((a, b) => a - b);
}
