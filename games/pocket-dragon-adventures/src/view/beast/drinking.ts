import { ticksPerSecond } from "../../rules/constants.ts";
import { drinkMoment, inMoment } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import { hump } from "./shapes.ts";
import {
  blendInto,
  ease,
  neutral,
  pawFL,
  pawFR,
  pawHL,
  pawHR,
  type Stance,
} from "./stance.ts";

// A potion drunk, whole-heartedly: up on its haunches with the flask in both paws; a look at it; the cork out in its teeth, pop; its head
// thrown back and the flask up, one gulp after another; a lick of its lips; and then it hits, and goes through the dragon from its middle
// to the tips of its wings; and out comes a very small burp. When each part of that comes, in seconds.
export const drinkBeats = {
  bites: 0.75,
  pops: 1.05,
  drinks: 1.6,
  gulp: 0.36,
  done: 3.1,
  hits: 3.6,
  burps: 4.35,
  end: 5,
} as const;

// How far into that the run is (seconds), or null when nobody is drinking.
export function drinkingAt(state: PlayState, alpha = 0): number | null {
  if (state.moment !== drinkMoment || !inMoment(state)) return null;
  return (state.tick - state.momentAt + alpha) / ticksPerSecond;
}

// How much is left in the flask (0 to 1): it goes down a gulp at a time.
export function leftIn(s: number): number {
  const b = drinkBeats;
  const many = (b.done - b.drinks) / b.gulp;
  const gone = Math.max(0, (s - b.drinks) / b.gulp);
  const whole = Math.min(many, Math.floor(gone) + ease((gone % 1) * 1.8));
  return Math.max(0, 1 - whole / many);
}
// How far up to its lips the flask is, and how far over it is tipped (0 to 1).
export const tipped = (s: number): number =>
  ease((s - drinkBeats.pops - 0.18) / 0.4) *
  (1 - ease((s - drinkBeats.done) / 0.3));
// A swallow going down, over and over while it drinks.
export const swallow = (s: number): number =>
  s < drinkBeats.drinks || s > drinkBeats.done + 0.2
    ? 0
    : Math.sin(Math.PI * (((s - drinkBeats.drinks) / drinkBeats.gulp) % 1));
// How hard it has it (0 to 1).
export const thrilled = (s: number): number =>
  ease((s - drinkBeats.hits) / 0.16) * (1 - ease((s - 4.2) / 0.7));

// Lays that over how it stands.
export function drank(stance: Stance, s: number | null, time: number): void {
  if (s === null) return;
  const b = drinkBeats;
  const up = ease(s / 0.42) * (1 - ease((s - b.end + 0.4) / 0.4));
  const bite = ease((s - b.bites) / 0.22) * (1 - ease((s - b.pops) / 0.1));
  const yank = hump(s, b.pops - 0.06, b.pops + 0.3);
  const tip = tipped(s);
  const gulp = swallow(s);
  const lick = hump(s, b.done + 0.12, b.hits - 0.04);
  const hit = thrilled(s);
  const burp = hump(s, b.burps, b.burps + 0.34);
  const pose = neutral();
  pose.rear = 0.92 - 0.08 * tip + 0.05 * hit;
  pose.sink = 0.05 + 0.02 * lick;
  pose.neck = -0.3 * (1 - tip) + 0.34 * tip - 0.03 * gulp + 0.12 * hit;
  // Down at it; the cork pulled; back to drink; up, wide awake; and the burp nods it.
  pose.head =
    -0.42 * ease(s / 0.4) * (1 - tip) * (1 - ease((s - b.done) / 0.3)) +
    0.42 * yank +
    0.5 * tip +
    0.07 * gulp +
    0.16 * hit -
    0.34 * burp;
  pose.headYaw = 0.34 * yank;
  pose.headRoll = -0.1 * bite + 0.12 * lick;
  pose.twist = 0.1 * yank;
  pose.breath = 0.5 * gulp + 0.9 * hit - 0.8 * burp;
  pose.jaw =
    0.32 * bite -
    0.1 * yank +
    0.3 * tip +
    0.1 * gulp +
    0.14 * lick +
    0.5 * hit +
    0.75 * burp;
  pose.lids =
    -0.5 * ease(s / 0.4) * (1 - ease((s - b.bites) / 0.2)) +
    0.5 * bite +
    0.95 * tip +
    0.6 * lick -
    1.1 * hit * (1 - burp) +
    0.8 * burp;
  pose.ears = 0.6 * (1 - tip) - 0.5 * tip + 0.16 * gulp + 1.1 * hit;
  const shiver = hit * Math.sin(time * 46);
  pose.shift = 0.006 * shiver;
  pose.wings = 0.12 + 1.05 * hit;
  pose.flap = 0.35 * hit * Math.sin(time * 13);
  pose.tailLift = -0.2 + 0.8 * hit;
  pose.tailSwing = 0.3 * Math.sin(time * 2.2) + 0.7 * hit * Math.sin(time * 17);
  pose.tailCurl = 0.6 - 0.5 * hit;
  for (const index of [pawHL, pawHR]) {
    const paw = pose.paws[index];
    if (paw !== undefined) paw.z = 0.09;
  }
  for (const index of [pawFL, pawFR]) {
    const paw = pose.paws[index];
    if (paw === undefined) continue;
    // Round the flask from either side; up with it; and thrown wide.
    paw.free = 1;
    paw.x = -0.03 - 0.01 * tip + 0.13 * hit;
    paw.y = 0.04 + 0.2 * tip + 0.05 * bite + 0.1 * hit;
    paw.z = 0.2 + 0.03 * tip - 0.09 * hit;
    paw.pitch = 0.35 - 1.1 * tip - 0.8 * hit;
  }
  blendInto(stance, pose, up);
}
