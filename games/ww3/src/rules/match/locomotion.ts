import {
  body,
  gweiEvery,
  gweiFrom,
  noStick,
  runAfter,
  tiredStamina,
} from "../constants.ts";
import { clampToArena, centres, ringOf, toRopes } from "../arena.ts";
import { isqrt, moved, toward } from "../geometry.ts";
import { shocked } from "./fences.ts";
import { brawlStep } from "./props.ts";
import { staggerFor } from "./land.ts";
import { emit, isOut } from "./shared.ts";
import { event, mode, stip, type MatchState, type Wrestler } from "./types.ts";

// Walking, running, bumping into each other and, in a Gas-Fee match, the ropes that bite.

export const walkSpeed = (wrestler: Wrestler): number => {
  const speed = 46 + wrestler.spd * 4;
  return wrestler.stamina < tiredStamina ? Math.floor((speed * 7) / 10) : speed;
};

export const runSpeed = (wrestler: Wrestler): number => 100 + wrestler.spd * 9;

// A free wrestler goes where the stick points: a walk, then a run once it has been held long enough (the computer runs only when it
// means to), unless a live fence is in the way. Standing still gets their breath back.
export function walk(match: MatchState, index: number): void {
  const wrestler = match.wrestlers[index];
  if (wrestler === undefined) return;
  if (wrestler.mode !== mode.idle) {
    wrestler.running = false;
    return;
  }
  if (wrestler.stick >= noStick) {
    wrestler.held = 0;
    wrestler.running = false;
    wrestler.stamina = Math.min(1_000, wrestler.stamina + 6);
    return;
  }
  wrestler.face = wrestler.stick;
  wrestler.held += 1;
  wrestler.running =
    wrestler.held >= runAfter &&
    wrestler.stamina >= tiredStamina &&
    (!wrestler.cpu || wrestler.sprint);
  const speed = wrestler.running ? runSpeed(wrestler) : walkSpeed(wrestler);
  if (wrestler.running) wrestler.stamina = Math.max(0, wrestler.stamina - 4);
  else wrestler.stamina = Math.min(1_000, wrestler.stamina + 3);
  const step = moved(wrestler.x, wrestler.z, wrestler.stick, speed);
  const [x, z] =
    match.stip === stip.brawl
      ? brawlStep(match, wrestler.x, wrestler.z, ...step)
      : step;
  if (shocked(match, index, wrestler, x, z)) return;
  wrestler.x = x;
  wrestler.z = z;
}

const solid = (wrestler: Wrestler): boolean =>
  !isOut(wrestler) &&
  (wrestler.mode === mode.idle ||
    wrestler.mode === mode.stagger ||
    wrestler.mode === mode.taunt ||
    wrestler.mode === mode.celebrate ||
    wrestler.mode === mode.rising);

// Two bodies standing in the same place push each other apart, half each.
export function separate(match: MatchState): void {
  const all = match.wrestlers;
  for (let a = 0; a < all.length; a += 1)
    for (let b = a + 1; b < all.length; b += 1) {
      const first = all[a];
      const second = all[b];
      if (first === undefined || second === undefined) continue;
      if (!solid(first) || !solid(second)) continue;
      const dx = second.x - first.x;
      const dz = second.z - first.z;
      const gap = isqrt(dx * dx + dz * dz);
      const overlap = body * 2 - gap;
      if (overlap <= 0) continue;
      const [ux, uz] =
        gap === 0
          ? [1_000, 0]
          : [Math.trunc((dx * 1_000) / gap), Math.trunc((dz * 1_000) / gap)];
      const push = Math.ceil(overlap / 2);
      [first.x, first.z] = clampToArena(
        first.x - Math.trunc((ux * push) / 1_000),
        first.z - Math.trunc((uz * push) / 1_000),
      );
      [second.x, second.z] = clampToArena(
        second.x + Math.trunc((ux * push) / 1_000),
        second.z + Math.trunc((uz * push) / 1_000),
      );
    }
}

// The Gwei ropes charge up every so often after the first half minute; anyone standing against them is shocked back toward the centre.
export function gweiRopes(match: MatchState): void {
  if (match.stip !== stip.gwei || match.tick < gweiFrom) return;
  match.voltage = Math.min(
    5,
    1 + Math.floor((match.tick - gweiFrom) / gweiEvery),
  );
  match.wrestlers.forEach((wrestler, index) => {
    if (!solid(wrestler) || wrestler.mode === mode.stagger) return;
    if (toRopes(wrestler.x, wrestler.z) > body + 40) return;
    wrestler.health = Math.max(0, wrestler.health - 6 * match.voltage);
    const [cx, cz] = centres[ringOf(wrestler.x, wrestler.z)] ?? [0, 0];
    const [x, z] = moved(
      wrestler.x,
      wrestler.z,
      toward(cx - wrestler.x, cz - wrestler.z),
      260,
    );
    wrestler.x = x;
    wrestler.z = z;
    emit(match, event.zap, index);
    staggerFor(match, index, 10);
  });
}
