import { doorAt, ladderAt, posts } from "../arena.ts";
import {
  climbTicks,
  comboWindow,
  doorReach,
  doorTicks,
  grabReach,
  groundReach,
  ladderClimbTicks,
  ladderReach,
  postReach,
  runReach,
  strikeReach,
  tauntTicks,
  tieUpTicks,
} from "../constants.ts";
import { toward, within } from "../geometry.ts";
import { kindAt, kindIndex } from "../kinds.ts";
import { holdFor, throwFor } from "./clinch.ts";
import { canFlow, enterFlow } from "./flow.ts";
import { startHold, startPin } from "./ground.ts";
import { useItem } from "./items.ts";
import { staggerFor } from "./land.ts";
import {
  emit,
  isDown,
  isStanding,
  nearestRival,
  roll,
  spend,
  wrestlerAt,
} from "./shared.ts";
import { beginToss, startFinisher } from "./toss.ts";
import {
  climbOf,
  event,
  mode,
  stip,
  type MatchState,
  type Wrestler,
} from "./types.ts";

// Where a ladder stands and where the cage door is (on the main ring's floor), and the turnbuckle posts round the three rings.
export { doorAt, ladderAt } from "../arena.ts";
// How close a rival must be to get caught up in a dance-off.
export const danceReach = 1_600;

const near = (self: Wrestler, reach: number) => (other: Wrestler) =>
  within(self.x, self.z, other.x, other.z, reach);

export const nearPost = (self: Wrestler): boolean =>
  posts.some(([x, z]) => within(self.x, self.z, x, z, postReach));

// A strike's target sees it coming: the computer decides now whether it will reverse; the player gets a window to press grapple in.
function warn(
  match: MatchState,
  attacker: Wrestler,
  target: Wrestler,
  impact: number,
): void {
  const reach = 3 + Math.floor(target.tec / 3);
  target.reverseUntil = match.tick + impact;
  target.willReverse =
    target.cpu &&
    roll(match, 100) <
      Math.max(2, 3 + target.tec * 2 + target.level * 3 - attacker.tec);
  target.reverseFrom = match.tick + impact - reach;
}

function startStrike(
  match: MatchState,
  index: number,
  kind: number,
  target: number,
): void {
  const self = wrestlerAt(match, index);
  if (self === null) return;
  const move = kindAt(kind);
  self.mode = mode.strike;
  self.move = kind;
  self.timer = move.length;
  self.other = target;
  self.running = false;
  spend(self, 20);
  const victim = wrestlerAt(match, target);
  if (victim !== null) {
    self.face = toward(victim.x - self.x, victim.z - self.z);
    if (isStanding(victim)) warn(match, self, victim, move.impact);
  }
}

function strike(match: MatchState, index: number, self: Wrestler): void {
  const returning = nearestRival(
    match,
    index,
    (other) => other.mode === mode.whipped && near(self, runReach)(other),
  );
  if (returning >= 0) return startStrike(match, index, self.run, returning);
  if (self.running) return startStrike(match, index, self.run, -1);
  const standing = nearestRival(
    match,
    index,
    (other) => isStanding(other) && near(self, strikeReach)(other),
  );
  if (standing >= 0) {
    self.combo = self.comboTimer > 0 ? self.combo + 1 : 1;
    self.comboTimer = comboWindow;
    const finisher = self.combo >= 3;
    if (finisher) self.combo = 0;
    return startStrike(
      match,
      index,
      finisher ? self.strike : kindIndex("jab"),
      standing,
    );
  }
  const grounded = nearestRival(
    match,
    index,
    (other) => isDown(other) && near(self, groundReach)(other),
  );
  if (grounded >= 0)
    return startStrike(match, index, kindIndex("stomp"), grounded);
  const anyDown = nearestRival(match, index, isDown);
  const downed = wrestlerAt(match, anyDown);
  const posts = match.stip !== stip.cage && match.stip !== stip.brawl;
  if (downed !== null && nearPost(self) && posts) {
    self.mode = mode.climb;
    self.climbing = climbOf.corner;
    self.timer = climbTicks;
    self.other = anyDown;
    self.tx = downed.x;
    self.tz = downed.z;
    spend(self, 30);
    emit(match, event.climb, index);
    return;
  }
  startStrike(match, index, kindIndex("jab"), -1);
}

function climbTo(
  match: MatchState,
  index: number,
  self: Wrestler,
  what: number,
  ticks: number,
): void {
  self.mode = mode.climb;
  self.climbing = what;
  self.timer = ticks;
  self.other = -1;
  emit(match, event.climb, index);
}

function grapple(match: MatchState, index: number, self: Wrestler): void {
  const [lx, lz] = ladderAt;
  if (
    (match.stip === stip.ladder || match.stip === stip.gwei) &&
    within(self.x, self.z, lx, lz, ladderReach)
  )
    return climbTo(match, index, self, climbOf.ladder, ladderClimbTicks);
  const [dx, dz] = doorAt;
  if (match.stip === stip.cage && within(self.x, self.z, dx, dz, doorReach))
    return climbTo(match, index, self, climbOf.door, doorTicks);
  const caught = nearestRival(
    match,
    index,
    (other) =>
      other.mode === mode.whipped && near(self, grabReach + 250)(other),
  );
  if (caught >= 0) return beginToss(match, index, caught, self.toss);
  const standing = nearestRival(
    match,
    index,
    (other) => isStanding(other) && near(self, grabReach)(other),
  );
  if (standing >= 0) return tieUp(match, index, standing);
  const grounded = nearestRival(
    match,
    index,
    (other) => isDown(other) && near(self, groundReach)(other),
  );
  const pins = match.stip !== stip.ladder && match.stip !== stip.gwei;
  if (grounded >= 0 && pins) startPin(match, index, grounded);
}

function tieUp(match: MatchState, index: number, target: number): void {
  const self = wrestlerAt(match, index);
  const victim = wrestlerAt(match, target);
  if (self === null || victim === null) return;
  self.mode = mode.tieLead;
  self.timer = tieUpTicks;
  self.other = target;
  self.face = toward(victim.x - self.x, victim.z - self.z);
  self.move = -1;
  victim.mode = mode.tieHeld;
  victim.timer = tieUpTicks;
  victim.other = index;
  victim.face = (self.face + 4) % 8;
  victim.reverseFrom = match.tick;
  victim.reverseUntil = match.tick + 4 + Math.floor(victim.tec / 2);
  victim.willReverse =
    victim.cpu &&
    roll(match, 100) <
      Math.max(2, 6 + victim.tec * 3 + victim.level * 3 - self.tec * 2);
  self.clinch = 0;
  // The computer picks its throw now, from the same table the player's stick picks from (a push or none).
  if (self.cpu) self.move = throwFor(self, victim, roll(match, 9));
  spend(self, 40);
  emit(match, event.tieUp, index);
}

function special(match: MatchState, index: number, self: Wrestler): void {
  const full = self.momentum >= 1_000;
  const standing = nearestRival(
    match,
    index,
    (other) => isStanding(other) && near(self, grabReach)(other),
  );
  if (full && standing >= 0) return startFinisher(match, index, standing);
  const grounded = nearestRival(
    match,
    index,
    (other) => isDown(other) && near(self, groundReach)(other),
  );
  if (useItem(match, index, self)) return;
  const holds = match.stip !== stip.ladder && match.stip !== stip.gwei;
  if (grounded >= 0 && holds)
    return startHold(
      match,
      index,
      grounded,
      false,
      holdFor(self, self.cpu ? roll(match, 9) : self.stick),
    );
  if (canFlow(match, index)) return enterFlow(match, index);
  self.mode = mode.taunt;
  self.timer = tauntTicks;
  self.running = false;
  emit(match, event.taunt, index);
  if (self.dances > 0) danceOff(match, index, self);
}

// A taunt by someone with signature dances: every free rival close enough stops to watch.
function danceOff(match: MatchState, index: number, self: Wrestler): void {
  let caught = 0;
  match.wrestlers.forEach((other, at) => {
    if (other.team === self.team || other.mode !== mode.idle) return;
    if (!within(self.x, self.z, other.x, other.z, danceReach)) return;
    staggerFor(match, at, 10 + self.dances * 5);
    caught += 1;
  });
  if (caught > 0) emit(match, event.danceOff, index);
}

// A button a free wrestler pressed: 0 strike, 1 grapple, 2 special.
export function act(match: MatchState, index: number, button: number): void {
  const self = wrestlerAt(match, index);
  if (self === null || self.mode !== mode.idle) return;
  if (button === 0) strike(match, index, self);
  else if (button === 1) grapple(match, index, self);
  else special(match, index, self);
}
