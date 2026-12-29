import { centreGap, fenceCrossed, onWalk, walks } from "../arena.ts";
import { clampToArena } from "../arena.ts";
import { staggerFor } from "./land.ts";
import { emit } from "./shared.ts";
import { event, type MatchState, type Wrestler } from "./types.ts";

// The electric fences across the walkways. Each is live most of the time and short-circuits for four seconds in every eighteen, on a
// beat of its own set at the bell; while the chain is halted every fence is down. Walking into a live one throws you back, shocked.

export const fenceCycle = 540;
export const fenceDown = 120;
export const zapDamage = 25;

export const fencePhase = (match: MatchState, walk: number): number =>
  (match.tick + match.sparks + walk * 211) % fenceCycle;

export const fenceLive = (match: MatchState, walk: number): boolean =>
  match.tick >= match.outage && fencePhase(match, walk) >= fenceDown;

// The fence that has just short-circuited says so, for the sparks and the crackle.
export function fenceTick(match: MatchState): void {
  if (match.tick < match.outage) return;
  walks.forEach((_, walk) => {
    if (fencePhase(match, walk) === 0) emit(match, event.short, walk);
  });
}

// Would a step from where `wrestler` stands to (x, z) go through a live fence? If so they are thrown back the way they came, shocked,
// and it says true.
export function shocked(
  match: MatchState,
  index: number,
  wrestler: Wrestler,
  x: number,
  z: number,
): boolean {
  const walk = fenceCrossed(wrestler.x, wrestler.z, x, z);
  if (walk < 0 || !fenceLive(match, walk)) return false;
  const [, , ux, uz] = walks[walk] ?? [0, 1, 1_000, 0];
  const [along] = onWalk(walk, wrestler.x, wrestler.z);
  const back = along < centreGap / 2 ? -280 : 280;
  [wrestler.x, wrestler.z] = clampToArena(
    wrestler.x + Math.trunc((ux * back) / 1_000),
    wrestler.z + Math.trunc((uz * back) / 1_000),
  );
  wrestler.health = Math.max(0, wrestler.health - zapDamage);
  wrestler.zaps += 1;
  emit(match, event.zap, index);
  staggerFor(match, index, 14);
  return true;
}
