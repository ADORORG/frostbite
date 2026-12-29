import {
  grappleButton,
  groundReach,
  runReach,
  strikeReach,
  tieUpTicks,
} from "../constants.ts";
import { moved, step, toward, turnBetween, within } from "../geometry.ts";
import { clampToArena } from "../arena.ts";
import { kindAt, kindIndex } from "../kinds.ts";
import { endMatch } from "./finish.ts";
import { holdTick, pinTick, startHold } from "./ground.ts";
import { hurt, knockDown, rise, strikeLands } from "./land.ts";
import { runSpeed } from "./locomotion.ts";
import {
  emit,
  gainMomentum,
  isDown,
  isStanding,
  nearestRival,
  release,
  wrestlerAt,
} from "./shared.ts";
import {
  beginToss,
  finisherLength,
  finishTieUp,
  tossEnds,
  tossImpact,
  tossLands,
} from "./toss.ts";
import {
  climbOf,
  event,
  method,
  mode,
  type MatchState,
  type Wrestler,
} from "./types.ts";

// Each mode moved on by one tick. Only the leading side of a pair (the thrower, the pinner, the holder, the one who tied up) moves the
// pair on; the other side waits.

const hittable = new Set<number>([
  mode.idle,
  mode.strike,
  mode.stagger,
  mode.taunt,
  mode.celebrate,
  mode.climb,
  mode.whipped,
  mode.pinning,
  mode.holding,
  mode.tieLead,
  mode.tieHeld,
  mode.rising,
]);

function runTarget(match: MatchState, index: number, self: Wrestler): number {
  return nearestRival(
    match,
    index,
    (other) =>
      hittable.has(other.mode) &&
      within(self.x, self.z, other.x, other.z, runReach) &&
      turnBetween(self.face, toward(other.x - self.x, other.z - self.z)) <= 1,
  );
}

function strikeImpact(match: MatchState, index: number, self: Wrestler): void {
  const move = kindAt(self.move);
  if (move.category === "run") {
    const target = runTarget(match, index, self);
    const victim = wrestlerAt(match, target);
    if (victim === null) return void emit(match, event.whiff, index);
    const base =
      victim.mode === mode.whipped
        ? Math.floor((move.damage * 13) / 10)
        : move.damage;
    return strikeLands(match, index, target, base, move.down);
  }
  const victim = wrestlerAt(match, self.other);
  if (self.move === kindIndex("stomp")) {
    if (victim === null || !isDown(victim))
      return void emit(match, event.whiff, index);
    hurt(self, victim, move.damage, 2);
    victim.timer += 6;
    return void emit(match, event.hit, self.other);
  }
  const lands =
    victim !== null &&
    hittable.has(victim.mode) &&
    within(self.x, self.z, victim.x, victim.z, strikeReach + 150);
  if (lands) strikeLands(match, index, self.other, move.damage, move.down);
  else emit(match, event.whiff, index);
}

function strikeTick(match: MatchState, index: number, self: Wrestler): void {
  self.timer -= 1;
  const move = kindAt(self.move);
  const impactAt = move.length - move.impact;
  const victim = wrestlerAt(match, self.other);
  const reversed =
    victim !== null &&
    victim.cpu &&
    victim.willReverse &&
    isStanding(victim) &&
    self.timer > impactAt &&
    match.tick >= victim.reverseFrom;
  if (reversed) {
    victim.willReverse = false;
    beginToss(match, self.other, index, kindIndex("armdrag"));
    return void emit(match, event.reversal, self.other);
  }
  if (move.category === "run" && self.timer > impactAt) {
    const [x, z] = moved(self.x, self.z, self.face, runSpeed(self));
    self.x = x;
    self.z = z;
  }
  if (self.timer === impactAt) strikeImpact(match, index, self);
  if (self.timer <= 0 && self.mode === mode.strike) release(self, mode.idle, 0);
}

function tieTick(match: MatchState, index: number, self: Wrestler): void {
  self.timer -= 1;
  const victim = wrestlerAt(match, self.other);
  if (victim !== null && victim.willReverse && self.timer === tieUpTicks - 3) {
    victim.willReverse = false;
    beginToss(match, self.other, index, kindIndex("armdrag"));
    return void emit(match, event.reversal, self.other);
  }
  // A throw asked for with Grapple goes as soon as the held one's chance to reverse has passed.
  const asked = self.queued === grappleButton && self.timer <= tieUpTicks - 4;
  if (self.timer <= 0 || asked) finishTieUp(match, index);
}

function tossTick(match: MatchState, index: number, self: Wrestler): void {
  self.timer -= 1;
  const victim = wrestlerAt(match, self.other);
  if (victim !== null) victim.timer = self.timer;
  const length = self.finishing
    ? finisherLength(self.move)
    : kindAt(self.move).length;
  if (self.timer === length - tossImpact(self)) tossLands(match, index);
  if (self.timer <= 0) tossEnds(match, index, startHold);
}

function climbTick(match: MatchState, index: number, self: Wrestler): void {
  self.timer -= 1;
  if (self.timer > 0) return;
  if (self.climbing === climbOf.ladder) {
    emit(match, event.ladderTop, index);
    return endMatch(match, self.team, method.ladder, index);
  }
  if (self.climbing === climbOf.door) {
    emit(match, event.escape, index);
    return endMatch(match, self.team, method.escape, index);
  }
  const target = wrestlerAt(match, self.other);
  if (target !== null && isDown(target)) {
    self.tx = target.x;
    self.tz = target.z;
  }
  self.mode = mode.dive;
  self.move = self.dive;
  self.timer = kindAt(self.dive).length;
  self.dives += 1;
}

function diveTick(match: MatchState, index: number, self: Wrestler): void {
  self.timer -= 1;
  if (self.timer > 0) return;
  [self.x, self.z] = clampToArena(self.tx, self.tz);
  const hit = nearestRival(
    match,
    index,
    (other) =>
      isDown(other) && within(other.x, other.z, self.tx, self.tz, groundReach),
  );
  const victim = wrestlerAt(match, hit);
  const move = kindAt(self.move);
  if (victim === null) {
    self.health = Math.max(0, self.health - 45);
    emit(match, event.diveMiss, index);
    return knockDown(match, index, 40);
  }
  hurt(self, victim, move.damage, 6);
  knockDown(match, hit, move.down);
  gainMomentum(self, 110);
  self.diveHits += 1;
  emit(match, event.diveHit, hit);
  release(self, mode.idle, 0);
  rise(self);
}

function whipTick(self: Wrestler): void {
  self.timer -= 1;
  const [sx, sz] = step(self.face);
  const speed = runSpeed(self);
  const [x, z] = moved(self.x, self.z, self.face, speed);
  // Against the ropes when the move came up short of where it was headed.
  const atRopes =
    Math.abs(self.x + Math.trunc((sx * speed) / 1_000) - x) +
      Math.abs(self.z + Math.trunc((sz * speed) / 1_000) - z) >
    40;
  self.x = x;
  self.z = z;
  if (self.tx === 0 && atRopes) {
    self.tx = 1;
    self.face = (self.face + 4) % 8;
  }
  if (self.timer <= 0) release(self, mode.stagger, 6);
}

function countDown(self: Wrestler, next: () => void): void {
  self.timer -= 1;
  if (self.timer <= 0) next();
}

export function progress(match: MatchState, index: number): void {
  const self = wrestlerAt(match, index);
  if (self === null) return;
  self.protect = Math.max(0, self.protect - 1);
  if (self.comboTimer > 0) self.comboTimer -= 1;
  switch (self.mode) {
    case mode.strike:
      return strikeTick(match, index, self);
    case mode.tieLead:
      return tieTick(match, index, self);
    case mode.toss:
      return tossTick(match, index, self);
    case mode.pinning:
      return pinTick(match, index);
    case mode.holding:
      return holdTick(match, index);
    case mode.climb:
      return climbTick(match, index, self);
    case mode.dive:
      return diveTick(match, index, self);
    case mode.whipped:
      return whipTick(self);
    case mode.down:
      return countDown(self, () => rise(self));
    case mode.taunt:
      return countDown(self, () => {
        gainMomentum(self, 120 + self.cha * 12 + self.dances * 80);
        release(self, mode.idle, 0);
      });
    case mode.celebrate:
      if (match.over) return;
      return countDown(self, () => release(self, mode.idle, 0));
    case mode.rising:
    case mode.stagger:
      return countDown(self, () => release(self, mode.idle, 0));
    default:
      return;
  }
}
