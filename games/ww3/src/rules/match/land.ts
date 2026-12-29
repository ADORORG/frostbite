import { risingTicks } from "../constants.ts";
import { emit, gainMomentum, release, wrestlerAt } from "./shared.ts";
import { event, mode, type MatchState, type Wrestler } from "./types.ts";

// What happens to a wrestler when a move lands on them.

// Takes health from `target` for a hit from `attacker`: the move's own weight, plus the attacker's power, less the target's toughness.
export function hurt(
  attacker: Wrestler,
  target: Wrestler,
  base: number,
  powerScale: number,
): number {
  const raw = Math.max(10, base + attacker.pow * powerScale - target.tou * 4);
  // Flow State gives half again, and takes a quarter; Diamond Hands take half.
  const full = attacker.flowing > 0 ? Math.floor((raw * 3) / 2) : raw;
  const damage =
    target.flowing > 0
      ? Math.floor(full / 4)
      : target.armour > 0
        ? Math.floor(full / 2)
        : full;
  target.health = Math.max(0, target.health - damage);
  attacker.hits += 1;
  gainMomentum(target, 12);
  return damage;
}

// Frees whoever `index` was tangled with when something knocks `index` out of it: a pin or hold is broken, a tie-up comes apart.
export function breakFree(match: MatchState, index: number): void {
  const wrestler = wrestlerAt(match, index);
  if (wrestler === null || wrestler.other < 0) return;
  const partner = wrestlerAt(match, wrestler.other);
  if (partner === null || partner.other !== index) return;
  if (partner.mode === mode.pinned || partner.mode === mode.held)
    release(partner, mode.down, 24);
  else if (partner.mode === mode.pinning || partner.mode === mode.holding)
    release(partner, mode.stagger, 10);
  else if (partner.mode === mode.tieLead || partner.mode === mode.tieHeld)
    release(partner, mode.idle, 0);
}

// How long a wrestler stays down: longer the more hurt they are, shorter the quicker they are.
export function downFor(target: Wrestler, base: number): number {
  return Math.max(
    20,
    base + Math.floor((target.maxHealth - target.health) / 25) - target.spd * 2,
  );
}

export function knockDown(
  match: MatchState,
  index: number,
  base: number,
): void {
  const target = wrestlerAt(match, index);
  if (target === null) return;
  breakFree(match, index);
  release(target, mode.down, downFor(target, base));
  target.downs += 1;
  target.climbing = 0;
}

export function staggerFor(
  match: MatchState,
  index: number,
  ticks: number,
): void {
  const target = wrestlerAt(match, index);
  if (target === null) return;
  breakFree(match, index);
  const longer = target.mode === mode.taunt ? ticks * 2 : ticks;
  release(target, mode.stagger, longer);
}

// A strike landing: a stagger, or a knockdown for the kinds that floor people (and for anyone caught on a climb).
export function strikeLands(
  match: MatchState,
  attackerIndex: number,
  targetIndex: number,
  base: number,
  down: number,
): void {
  const attacker = wrestlerAt(match, attackerIndex);
  const target = wrestlerAt(match, targetIndex);
  if (attacker === null || target === null) return;
  const damage = hurt(attacker, target, base, 3);
  gainMomentum(attacker, 40 + attacker.cha * 3);
  emit(match, event.hit, targetIndex);
  const floored =
    down > 0 || target.mode === mode.climb || target.mode === mode.whipped;
  if (floored) knockDown(match, targetIndex, Math.max(down, 40));
  else staggerFor(match, targetIndex, 8 + Math.floor(damage / 10));
}

// Back on their feet after a knockdown.
export function rise(wrestler: Wrestler): void {
  wrestler.mode = mode.rising;
  wrestler.timer = risingTicks;
}
