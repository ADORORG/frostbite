import {
  grabReach,
  groundReach,
  ironCentre,
  ladderReach,
  noStick,
  ropeReach,
  strikeReach,
} from "../constants.ts";
import { nearMiddle, posts, toRopes } from "../arena.ts";
import { distanceSquared, within } from "../geometry.ts";
import { doorAt, ladderAt, nearPost } from "./attack.ts";
import { itemPlan } from "./ai-items.ts";
import {
  isDown,
  isOut,
  isStanding,
  nearestRival,
  roll,
  wrestlerAt,
} from "./shared.ts";
import { goTo, press } from "./steer.ts";
import { mode, stip, type MatchState, type Wrestler } from "./types.ts";

// The computer's wrestlers: every few ticks each one looks at the ring and picks something to do, steering toward it in between. The
// better it plays (its level), the more often it looks. It uses the same buttons and moves as the player; only the choosing is its own.

function nearestPost(self: Wrestler): readonly [number, number] {
  return posts.reduce((best, post) =>
    distanceSquared(self.x, self.z, post[0], post[1]) <
    distanceSquared(self.x, self.z, best[0], best[1])
      ? post
      : best,
  );
}

// Off to pull a teammate out of a pin or a hold.
function rescue(match: MatchState, index: number, self: Wrestler): boolean {
  const caught = match.wrestlers.find(
    (other, at) =>
      at !== index &&
      other.team === self.team &&
      (other.mode === mode.pinned || other.mode === mode.held),
  );
  const attacker = wrestlerAt(match, caught?.other ?? -1);
  if (attacker === null) return false;
  self.target = caught?.other ?? -1;
  if (within(self.x, self.z, attacker.x, attacker.z, strikeReach))
    press(match, index, self, 0);
  else goTo(match, self, attacker.x, attacker.z);
  return true;
}

// The way out of a ladder or cage match, taken only when every rival is down for a while; and anyone already climbing it is the first
// thing to stop.
function goal(match: MatchState, index: number, self: Wrestler): boolean {
  const ladder = match.stip === stip.ladder || match.stip === stip.gwei;
  const cage = match.stip === stip.cage;
  if (!ladder && !cage) return false;
  const climber = match.wrestlers.findIndex(
    (other) =>
      other.team !== self.team &&
      other.mode === mode.climb &&
      other.climbing !== 0,
  );
  const above = wrestlerAt(match, climber);
  if (above !== null) {
    self.target = climber;
    if (within(self.x, self.z, above.x, above.z, strikeReach))
      press(match, index, self, 0);
    else goTo(match, self, above.x, above.z);
    return true;
  }
  const clear = match.wrestlers.every(
    (other) =>
      other.team === self.team ||
      isOut(other) ||
      (isDown(other) && other.timer >= 30),
  );
  if (!clear || roll(match, 100) >= 40 + self.level * 8) return false;
  const [gx, gz] = ladder ? ladderAt : doorAt;
  self.target = -1;
  if (within(self.x, self.z, gx, gz, ladder ? ladderReach : 650))
    press(match, index, self, 1);
  else goTo(match, self, gx, gz);
  return true;
}

function onDowned(
  match: MatchState,
  index: number,
  self: Wrestler,
  target: Wrestler,
): void {
  const counted =
    match.stip !== stip.iron ||
    nearMiddle(target.x, target.z, ironCentre - 150);
  const pins =
    match.stip !== stip.ladder && match.stip !== stip.gwei && counted;
  if (!within(self.x, self.z, target.x, target.z, groundReach)) {
    const flyer = self.style === "H" || self.style === "S";
    const [px, pz] = nearestPost(self);
    if (
      flyer &&
      roll(match, 100) < 45 &&
      within(self.x, self.z, px, pz, 1_600)
    ) {
      self.target = -1;
      if (nearPost(self)) press(match, index, self, 0);
      else goTo(match, self, px, pz);
      return;
    }
    return goTo(match, self, target.x, target.z);
  }
  const hurt = target.health * 2 < target.maxHealth;
  const r = roll(match, 100);
  if (pins && (hurt || r < 30 + self.level * 5))
    return press(match, index, self, 1);
  const byRopes = toRopes(target.x, target.z) <= ropeReach + 200;
  if (pins && !byRopes && (self.style === "T" || r < 50))
    return press(match, index, self, 2);
  press(match, index, self, 0);
}

function onStanding(
  match: MatchState,
  index: number,
  self: Wrestler,
  target: Wrestler,
): void {
  if (!within(self.x, self.z, target.x, target.z, strikeReach + 100))
    return goTo(match, self, target.x, target.z);
  const close = within(self.x, self.z, target.x, target.z, grabReach);
  if (self.momentum >= 1_000 && close && roll(match, 100) < 70)
    return press(match, index, self, 2);
  const grabs = self.style === "P" || self.style === "T" ? 70 : 52;
  const r = roll(match, 100);
  if (r < grabs && close) return press(match, index, self, 1);
  if (r >= 94 && self.style === "S" && self.momentum < 1_000)
    return press(match, index, self, 2);
  press(match, index, self, 0);
}

function decide(match: MatchState, index: number, self: Wrestler): void {
  if (rescue(match, index, self) || goal(match, index, self)) return;
  if (itemPlan(match, index, self)) return;
  self.target = nearestRival(match, index);
  const target = wrestlerAt(match, self.target);
  if (target === null) {
    self.stick = noStick;
    return;
  }
  if (isDown(target)) return onDowned(match, index, self, target);
  if (isStanding(target) || target.mode === mode.rising)
    return onStanding(match, index, self, target);
  if (self.momentum < 1_000 && roll(match, 100) < 12)
    return press(match, index, self, 2);
  goTo(match, self, target.x, target.z);
}

// One tick of thinking for a computer wrestler who is free to act.
export function think(match: MatchState, index: number): void {
  const self = wrestlerAt(match, index);
  if (self === null || !self.cpu || self.mode !== mode.idle) return;
  if (self.think > 0) {
    self.think -= 1;
    const chasing = wrestlerAt(match, self.target);
    if (chasing !== null && !isOut(chasing))
      goTo(match, self, chasing.x, chasing.z);
    else if (self.stick < noStick) goTo(match, self, self.tx, self.tz);
    return;
  }
  self.think = Math.max(2, 9 - self.level) + roll(match, 4);
  decide(match, index, self);
}
