import { Vector3 } from "three";

import type { Scene } from "../../encore.ts";
import { flightFor } from "../../encore.ts";
import { ticksPerSecond } from "../../rules/constants.ts";

// The last flight, as numbers. The ancient dragon gathers itself in the hall and leaps; comes up out of the top of the tower into the night;
// flies, with the little one between its horns; goes down over Defu's acid waste and burns it clean from end to end; and away, into the
// morning, until it is very small. When each part begins, in seconds:
export const flightBeats = {
  leaps: 1.3,
  out: 3.5,
  beside: 6.8,
  dives: 10.6,
  burns: 12.5,
  over: 13.4,
  along: 16.8,
  spent: 21.2,
  away: 21.6,
  end: flightFor / ticksPerSecond,
} as const;

// Far from everything else: where the foot of the tower is in this place.
export const flightAt = new Vector3(0, 0, -1_400);

// Seconds since it was told to fly; it goes on and on behind the title.
export const flightSeconds = (scene: Scene, alpha = 0): number =>
  (scene.ticks - scene.since + alpha) / ticksPerSecond +
  (scene.mood === "title" ? flightBeats.end : 0);
export const inFlight = (scene: Scene | null): scene is Scene =>
  scene !== null && (scene.mood === "fly" || scene.mood === "title");

// A smooth line through some numbers at some times.
export function curve(
  keys: readonly (readonly [number, number])[],
): (t: number) => number {
  const slope = (k: number): number => {
    const a = keys[Math.max(0, k - 1)] ?? [0, 0];
    const b = keys[Math.min(keys.length - 1, k + 1)] ?? [0, 0];
    return b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]);
  };
  return (t) => {
    const last = keys[keys.length - 1] ?? [0, 0];
    if (t >= last[0]) return last[1] + slope(keys.length - 1) * (t - last[0]);
    let k = 0;
    while (k < keys.length - 2 && t >= (keys[k + 1]?.[0] ?? 0)) k += 1;
    const [t0, a] = keys[k] ?? [0, 0];
    const [t1, b] = keys[k + 1] ?? [1, 0];
    const wide = t1 - t0;
    const u = Math.max(0, (t - t0) / wide);
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * a +
      (u3 - 2 * u2 + u) * wide * slope(k) +
      (3 * u2 - 2 * u3) * b +
      (u3 - u2) * wide * slope(k + 1)
    );
  };
}

// How far north it has gone, and how high it is (metres), from when it is out of the tower.
const gone = curve([
  [3.5, 0],
  [4.6, 1],
  [5.6, 8],
  [6.8, 26],
  [10.6, 86],
  [12.5, 122],
  [16.8, 199],
  [21.2, 279],
  [26, 368],
  [31, 470],
]);
const high = curve([
  [3.5, 30],
  [4.3, 50],
  [5.4, 62],
  [6.8, 65],
  [10.6, 56],
  [12.6, 18],
  [14, 13.5],
  [19, 13],
  [21.6, 17],
  [25, 36],
  [31, 70],
]);
// The way it winds over the land.
export const bends = (d: number): number =>
  13 * Math.sin(d * 0.021 + 0.4) + 6 * Math.sin(d * 0.047);

export interface Flown {
  readonly at: Vector3;
  // Which way it faces (radians from south round to the east), its nose up, and leaned over to its left.
  face: number;
  pitch: number;
  bank: number;
}
export const createFlown = (): Flown => ({
  at: new Vector3(),
  bank: 0,
  face: Math.PI,
  pitch: 0,
});
const wing = 4.1;
export function flown(s: number, into: Flown): Flown {
  const d = gone(s);
  const beat = Math.sin(s * wing);
  into.at.set(bends(d), high(s) + 0.35 * beat, -d).add(flightAt);
  const ahead = d + 1;
  const dx = bends(ahead) - bends(d);
  into.face = Math.atan2(dx, -1);
  const rise = high(s + 0.2) - high(s - 0.2);
  const on = Math.max(1, gone(s + 0.2) - gone(s - 0.2));
  into.pitch = Math.max(-0.62, Math.min(0.9, Math.atan2(rise, on))) * 0.62;
  const turn = bends(d + 6) - 2 * bends(d) + bends(d - 6);
  into.bank = Math.max(-0.45, Math.min(0.45, turn * 0.32));
  return into;
}
export const beating = (s: number): number => s * wing;

// How far along the land its fire has reached, and where it began.
export const burnFrom = 128;
const throwTo = 13;
export const burnt = (s: number): number =>
  s < flightBeats.burns
    ? burnFrom - 1
    : gone(Math.min(s, flightBeats.spent)) +
      throwTo -
      6 * (1 - Math.min(1, (s - flightBeats.burns) / 0.4));
// How hard it is breathing.
export const breathing = (s: number): number =>
  Math.max(
    0,
    Math.min(1, (s - flightBeats.burns + 0.15) / 0.25) *
      Math.min(1, (flightBeats.spent - s) / 0.35),
  );
