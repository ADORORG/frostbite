import { groundReach, strikeReach } from "../constants.ts";
import { within } from "../geometry.ts";
import { hurt, knockDown, staggerFor } from "./land.ts";
import {
  emit,
  gainMomentum,
  isDown,
  isStanding,
  nearestRival,
  wrestlerAt,
} from "./shared.ts";
import { event, item, mode, type MatchState, type Wrestler } from "./types.ts";

// The power-ups: picked up by walking over them, used with the special button.
//
// - Green Candle: the Moon Shot, launching the nearest rival sky-high (or, with nobody near, a pump of momentum).
// - Red Candle: a club that swings three times, each hit dumping the victim's momentum.
// - FUD Tears: a puddle thrown at a rival up to three metres off, who slips and goes down.
// - Coffin: lays a downed rival to rest for five seconds.
// - Diamond Hands: ten seconds of taking half damage.
// - Rug: pulled from under a standing rival two metres off.

export const itemReach = 420;
export const moonReach = 1_300;
export const tearsReach = 3_000;
export const rugReach = 2_000;
export const armourTicks = 300;
export const restBase = 150;
// For Diamond Hands, which needs no victim.
export const selfUse = -2;

// Who the power-up in hand would hit right now: a rival's index, `selfUse`, or -1 for nobody.
export function itemTarget(
  match: MatchState,
  index: number,
  self: Wrestler,
): number {
  const near = (reach: number, accept: (other: Wrestler) => boolean): number =>
    nearestRival(
      match,
      index,
      (other) =>
        accept(other) && within(self.x, self.z, other.x, other.z, reach),
    );
  switch (self.item) {
    case item.green:
      return near(moonReach, (other) => isStanding(other) || isDown(other));
    case item.red:
      return near(strikeReach + 150, isStanding);
    case item.tears:
      return near(tearsReach, isStanding);
    case item.coffin:
      return near(groundReach + 250, isDown);
    case item.diamond:
      return selfUse;
    case item.rug:
      return near(rugReach, isStanding);
    default:
      return -1;
  }
}

function strike(match: MatchState, self: Wrestler, target: number): void {
  const victim = wrestlerAt(match, target);
  if (victim === null) return;
  switch (self.item) {
    case item.green:
      hurt(self, victim, 110, 4);
      knockDown(match, target, 70);
      gainMomentum(self, 250);
      self.moons += 1;
      return;
    case item.red:
      hurt(self, victim, 60, 3);
      victim.momentum = Math.max(0, victim.momentum - 250);
      staggerFor(match, target, 22);
      return;
    case item.coffin:
      hurt(self, victim, 90, 3);
      knockDown(match, target, restBase);
      gainMomentum(self, 300);
      self.rests += 1;
      return;
    default:
      hurt(self, victim, self.item === item.rug ? 45 : 25, 2);
      knockDown(match, target, self.item === item.rug ? 60 : 45);
  }
}

// The special button with a power-up in hand: true when it was used, false when nothing suits it yet (and the button does what it
// always does).
export function useItem(
  match: MatchState,
  index: number,
  self: Wrestler,
): boolean {
  const kind = self.item;
  if (kind < 0) return false;
  const target = itemTarget(match, index, self);
  if (target === selfUse) self.armour = armourTicks;
  else if (target >= 0) strike(match, self, target);
  else if (kind === item.green) gainMomentum(self, 400);
  else return false;
  emit(match, event.used + kind, index);
  self.uses -= 1;
  if (self.uses <= 0) {
    self.item = -1;
    self.uses = 0;
  }
  return true;
}

// Each tick: anyone free and empty-handed standing on a power-up picks it up, and Diamond Hands wear off.
export function itemsTick(match: MatchState): void {
  match.wrestlers.forEach((wrestler, index) => {
    if (wrestler.armour > 0) wrestler.armour -= 1;
    if (wrestler.flowing > 0) wrestler.flowing -= 1;
    if (wrestler.mode !== mode.idle || wrestler.item >= 0) return;
    const at = match.items.findIndex(({ x, z }) =>
      within(wrestler.x, wrestler.z, x, z, itemReach),
    );
    const found = match.items[at];
    if (found === undefined) return;
    match.items.splice(at, 1);
    wrestler.item = found.kind;
    wrestler.uses = found.kind === item.red ? 3 : 1;
    emit(match, event.grabbed + found.kind, index);
  });
}
