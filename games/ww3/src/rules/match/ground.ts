import { countTicks, holdLimit, ironCentre, ropeReach } from "../constants.ts";
import { nearMiddle, toRopes } from "../arena.ts";
import { toward } from "../geometry.ts";
import { kindAt } from "../kinds.ts";
import { fall } from "./finish.ts";
import { emit, release, wrestlerAt } from "./shared.ts";
import {
  event,
  method,
  mode,
  stip,
  type MatchState,
  type Wrestler,
} from "./types.ts";

// Pins and submissions: one wrestler on the mat, one on top, and a count or a squeeze against the one underneath fighting free.

// What it takes to kick out: more the more hurt the one pinned is, and more again just after a finisher.
export const kickoutNeeds = (pinned: Wrestler): number =>
  50 + Math.floor((pinned.maxHealth - pinned.health) / 3) + pinned.protect;

// What makes someone tap: less the more hurt they are.
export const tapAt = (held: Wrestler): number =>
  300 + Math.floor((held.health * 500) / held.maxHealth);

// One press of a button by someone pinned or caught: how much it does.
export const struggle = (wrestler: Wrestler): number =>
  10 + Math.floor(wrestler.tou / 2);

// How often the computer struggles: every few ticks, faster the better it plays and the tougher it is.
export const struggleEvery = (wrestler: Wrestler): number =>
  Math.max(4, 12 - wrestler.level - Math.floor(wrestler.tou / 4));

function pair(
  match: MatchState,
  index: number,
  target: number,
  top: Wrestler["mode"],
  under: Wrestler["mode"],
): Wrestler | null {
  const self = wrestlerAt(match, index);
  const victim = wrestlerAt(match, target);
  if (self === null || victim === null) return null;
  self.mode = top;
  self.timer = 0;
  self.other = target;
  self.count = 0;
  self.running = false;
  self.face = toward(victim.x - self.x, victim.z - self.z);
  victim.mode = under;
  victim.timer = 0;
  victim.other = index;
  victim.escape = 0;
  return self;
}

export function startPin(
  match: MatchState,
  index: number,
  target: number,
): void {
  pair(match, index, target, mode.pinning, mode.pinned);
}

export function startHold(
  match: MatchState,
  index: number,
  target: number,
  finishing: boolean,
  kind = -1,
): void {
  const self = pair(match, index, target, mode.holding, mode.held);
  const victim = wrestlerAt(match, target);
  if (self === null || victim === null) return;
  self.finishing = finishing;
  self.move = finishing ? self.finisher : kind >= 0 ? kind : self.hold;
  self.pressure = finishing ? Math.floor((tapAt(victim) * 2) / 5) : 0;
}

function kickout(
  match: MatchState,
  pinner: Wrestler,
  pinned: Wrestler,
  pinnedIndex: number,
): void {
  pinned.kickouts += 1;
  emit(match, event.kickout, pinnedIndex);
  release(pinner, mode.stagger, 12);
  release(pinned, mode.down, 14);
}

// One tick of a pin, from the pinner's side.
export function pinTick(match: MatchState, index: number): void {
  const self = wrestlerAt(match, index);
  const victim = wrestlerAt(match, self?.other ?? -1);
  if (self === null || victim === null) return;
  self.timer += 1;
  if (victim.cpu && self.timer % struggleEvery(victim) === 0)
    victim.escape += struggle(victim);
  if (victim.escape >= kickoutNeeds(victim))
    return kickout(match, self, victim, self.other);
  const counted =
    match.stip !== stip.iron || nearMiddle(victim.x, victim.z, ironCentre);
  if (!counted) {
    if (self.timer < countTicks) return;
    emit(match, event.noCount, self.other);
    release(self, mode.idle, 0);
    release(victim, mode.down, 20);
    return;
  }
  if (self.timer % countTicks !== 0) return;
  self.count += 1;
  emit(match, event.count1 + self.count - 1, self.other);
  if (self.count >= 3) fall(match, index, self.other, method.pin);
}

// One tick of a submission, from the holder's side: the squeeze grows, the one caught struggles it back, and a rope ends it unless
// this is a cage.
export function holdTick(match: MatchState, index: number): void {
  const self = wrestlerAt(match, index);
  const victim = wrestlerAt(match, self?.other ?? -1);
  if (self === null || victim === null) return;
  self.timer += 1;
  if (victim.cpu && self.timer % struggleEvery(victim) === 0)
    victim.escape += struggle(victim) - 4;
  const rate =
    3 + Math.floor((self.pow + self.tec) / 4) + (self.finishing ? 5 : 0);
  self.pressure = Math.max(0, self.pressure + rate - victim.escape);
  victim.escape = 0;
  if (self.timer % 8 === 0)
    victim.health = Math.max(0, victim.health - kindAt(self.move).damage);
  if (self.pressure >= tapAt(victim))
    return fall(match, index, self.other, method.submission);
  const ropeBreak =
    match.stip !== stip.cage &&
    match.stip !== stip.brawl &&
    self.timer >= 20 &&
    toRopes(victim.x, victim.z) <= ropeReach;
  if (ropeBreak) {
    emit(match, event.ropeBreak, self.other);
    release(self, mode.idle, 0);
    release(victim, mode.down, 12);
    return;
  }
  if (self.timer >= holdLimit) {
    release(self, mode.stagger, 6);
    release(victim, mode.down, 10);
  }
}
