import { toward } from "../geometry.ts";
import { kindIndex, type KindName } from "../kinds.ts";
import { hurt } from "./land.ts";
import { emit, wrestlerAt } from "./shared.ts";
import { event, mode, type MatchState, type Wrestler } from "./types.ts";

// Grappling: the throws from a tie-up and the holds on the mat, picked by the way the stick is pushed, and the knees thrown in the
// clinch. From a tie-up, relative to the rival: toward them is the leader's signature throw, the front corners a DDT or a neckbreaker,
// the sides a hip toss or a body slam, the back corners a backbreaker or a belly-to-belly, away a whip into the ropes, and no push a
// suplex. A powerhouse turns the slam into a powerbomb and the backbreaker into a spinebuster; a quick wrestler turns the hip toss
// into a rana and the neckbreaker into a cutter. On the mat the stick picks the hold: none for the wrestler's own, across for an
// armbar, up or down for the crab, a corner for a sleeper or a clutch.

// A whip into the ropes rather than a throw.
export const whipped = -2;
// Knees a leader can throw before the tie-up must end, and what each does.
export const clinchStrikes = 3;
export const clinchDamage = 34;
// A stat this high (of 12) changes a throw into its bigger cousin.
const strong = 8;

// By the push relative to the rival (0 toward, counter-clockwise): the throw, and what a powerhouse or a quick wrestler does instead.
const throws: readonly (readonly [
  KindName | "signature" | "whip",
  KindName | null,
  KindName | null,
])[] = [
  ["signature", null, null],
  ["ddt", null, null],
  ["armdrag", null, "rana"],
  ["backbreaker", "spinebuster", null],
  ["whip", null, null],
  ["belly", null, null],
  ["slam", "powerbomb", null],
  ["neckbreaker", null, "cutter"],
];

// The throw (a kind's number), or `whipped`, for a push of the stick (8 for none).
export function throwFor(
  self: Wrestler,
  victim: Wrestler,
  stick: number,
): number {
  if (stick < 0 || stick > 7) return kindIndex("suplex");
  const facing = toward(victim.x - self.x, victim.z - self.z);
  const [base, power, speed] = throws[(stick - facing + 8) % 8] ??
    throws[0] ?? ["signature", null, null];
  if (base === "signature") return self.toss;
  if (base === "whip") return whipped;
  if (power !== null && self.pow >= strong) return kindIndex(power);
  if (speed !== null && self.spd >= strong) return kindIndex(speed);
  return kindIndex(base);
}

const holds: readonly KindName[] = ["armbar", "sleeper", "crab", "clutch"];

// The hold for a push of the stick (8 for none: the wrestler's own).
export function holdFor(self: Wrestler, stick: number): number {
  if (stick < 0 || stick > 7) return self.hold;
  return kindIndex(holds[stick % 4] ?? "armbar");
}

// A knee to the body in the clinch: it hurts, builds momentum, and keeps the tie-up going a moment longer; only so many.
export function clinchStrike(match: MatchState, index: number): boolean {
  const self = wrestlerAt(match, index);
  const victim = wrestlerAt(match, self?.other ?? -1);
  if (self === null || victim === null || self.mode !== mode.tieLead)
    return false;
  if (self.clinch >= clinchStrikes) return false;
  self.clinch += 1;
  hurt(self, victim, clinchDamage, 2);
  self.momentum = Math.min(1_000, self.momentum + 60);
  self.timer = Math.max(self.timer, 8);
  victim.timer = self.timer;
  emit(match, event.hit, index);
  return true;
}
