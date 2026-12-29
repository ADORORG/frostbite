import { clampToArena } from "../arena.ts";
import { step, toward } from "../geometry.ts";
import { kindAt, kindIndex } from "../kinds.ts";
import { throwFor, whipped } from "./clinch.ts";
import { hurt, knockDown } from "./land.ts";
import {
  emit,
  gainMomentum,
  release,
  roll,
  spend,
  wrestlerAt,
} from "./shared.ts";
import { event, mode, type MatchState, type Wrestler } from "./types.ts";

// Throws, from the tie-up to the landing, and finishers, which are throws nobody walks away from easily.

const behind = new Set([kindIndex("suplex"), kindIndex("belly")]);

// How long a move takes when it is a finisher: longer, with a flourish before the impact.
export function finisherLength(kind: number): number {
  const move = kindAt(kind);
  if (move.category === "throw") return move.length + 14;
  if (move.category === "aerial") return move.length + 18;
  if (move.category === "hold") return 26;
  return 34;
}

export const tossImpact = (wrestler: Wrestler): number => {
  const move = kindAt(wrestler.move);
  return wrestler.finishing
    ? finisherLength(wrestler.move) - 8
    : move.category === "throw"
      ? move.impact
      : Math.floor((move.length * 7) / 10);
};

// Starts a throw of `kind` by `index` on `target`, both locked together until it lands.
export function beginToss(
  match: MatchState,
  index: number,
  target: number,
  kind: number,
): void {
  const self = wrestlerAt(match, index);
  const victim = wrestlerAt(match, target);
  if (self === null || victim === null) return;
  const length = kindAt(kind).length;
  self.mode = mode.toss;
  self.move = kind;
  self.timer = length;
  self.other = target;
  self.finishing = false;
  self.running = false;
  self.face = toward(victim.x - self.x, victim.z - self.z);
  victim.mode = mode.tossed;
  victim.move = kind;
  victim.timer = length;
  victim.other = index;
  victim.running = false;
  victim.face = (self.face + 4) % 8;
  victim.reverseFrom = -1;
  victim.reverseUntil = -1;
  victim.willReverse = false;
  spend(self, 30);
}

// Can `self` lift `victim`? A super heavyweight is too much for anyone light and not very strong.
export const canLift = (self: Wrestler, victim: Wrestler): boolean =>
  victim.weight < 3 || self.weight >= 2 || self.pow >= 8;

function reverse(
  match: MatchState,
  defender: number,
  attacker: number,
  kind: number,
): void {
  beginToss(match, defender, attacker, kind);
  emit(match, event.reversal, defender);
}

// The end of a tie-up: the throw the leader chose (by the stick for the player, `clinch.ts`; picked at the tie-up for the computer),
// or a reversal when the held one is too heavy to lift.
export function finishTieUp(match: MatchState, index: number): void {
  const self = wrestlerAt(match, index);
  const victim = wrestlerAt(match, self?.other ?? -1);
  if (self === null || victim === null) return;
  self.queued = -1;
  const kind = self.cpu ? self.move : throwFor(self, victim, self.stick);
  if (kind === whipped) return whip(match, self, victim);
  if (kindAt(kind).lift && !canLift(self, victim))
    return reverse(match, self.other, index, kindIndex("armdrag"));
  beginToss(match, index, self.other, kind);
}

function whip(match: MatchState, self: Wrestler, victim: Wrestler): void {
  const target = self.other;
  release(self, mode.idle, 0);
  victim.mode = mode.whipped;
  victim.timer = 75;
  victim.other = -1;
  victim.face = self.face;
  victim.tx = 0;
  emit(match, event.whip, target);
}

// The held wrestler reverses the tie-up into a quick arm drag.
export function reverseTieUp(match: MatchState, index: number): void {
  const self = wrestlerAt(match, index);
  if (self === null || self.mode !== mode.tieHeld) return;
  reverse(match, index, self.other, kindIndex("armdrag"));
}

export function startFinisher(
  match: MatchState,
  index: number,
  target: number,
): void {
  const self = wrestlerAt(match, index);
  const victim = wrestlerAt(match, target);
  if (self === null || victim === null) return;
  self.momentum = 0;
  self.finishers += 1;
  emit(match, event.finisher, index);
  const counters =
    victim.tec >= 8 &&
    (victim.cpu ? roll(match, 100) < 4 + victim.level * 2 : false);
  if (counters) return reverse(match, target, index, victim.toss);
  beginToss(match, index, target, self.finisher);
  const length = finisherLength(self.finisher);
  self.finishing = true;
  self.timer = length;
  victim.timer = length;
  victim.reverseFrom = match.tick;
  victim.reverseUntil = victim.tec >= 8 ? match.tick + 3 : -1;
}

// Where the thrown one lands: in front of the thrower, or behind for the kinds that go over the top.
function landing(self: Wrestler): readonly [number, number] {
  const [sx, sz] = step(behind.has(self.move) ? self.face + 4 : self.face);
  return clampToArena(
    self.x + Math.trunc((sx * 650) / 1_000),
    self.z + Math.trunc((sz * 650) / 1_000),
  );
}

// The moment a throw lands: the hurt, the thud and the momentum.
export function tossLands(match: MatchState, index: number): void {
  const self = wrestlerAt(match, index);
  const victim = wrestlerAt(match, self?.other ?? -1);
  if (self === null || victim === null) return;
  const move = kindAt(self.move);
  const [x, z] = landing(self);
  victim.x = x;
  victim.z = z;
  if (move.category === "hold") return;
  const base = self.finishing ? move.damage + 150 : move.damage;
  hurt(self, victim, base, self.finishing ? 10 : 6);
  gainMomentum(self, self.finishing ? 0 : 70 + self.cha * 5);
  if (self.finishing) victim.protect = 160;
  emit(match, event.slam, self.other);
}

// The end of a throw: the thrown one stays down; the thrower is free.
export function tossEnds(
  match: MatchState,
  index: number,
  hold: (
    match: MatchState,
    holder: number,
    victim: number,
    finishing: boolean,
  ) => void,
): void {
  const self = wrestlerAt(match, index);
  if (self === null) return;
  const target = self.other;
  const move = kindAt(self.move);
  const finishing = self.finishing;
  if (finishing && move.category === "hold") {
    release(self, mode.idle, 0);
    const victim = wrestlerAt(match, target);
    if (victim !== null) release(victim, mode.down, 30);
    return hold(match, index, target, true);
  }
  release(self, mode.idle, 0);
  knockDown(match, target, finishing ? move.down + 50 : move.down);
}
