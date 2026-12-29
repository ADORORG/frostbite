import { Vector3 } from "three";

import { smooth } from "../body/profile.ts";

// What each toy does once it is on its feet, `t` seconds after it got there (a toy that is done stands, or lies, where it ended).
export type Antic = "march" | "nod" | "rock" | "roll" | "spin";
export interface Doing {
  // What it leans about, in its own frame, and how far.
  readonly about: Vector3;
  readonly lean: number;
  // How far on it has gone, and to its left; how high its middle is; and how far round it has turned.
  readonly by: number;
  readonly high: number;
  readonly on: number;
  readonly turn: number;
}

const [across, ahead] = [new Vector3(1, 0, 0), new Vector3(0, 0, 1)];
const still = (high: number): Doing => ({
  about: ahead,
  by: 0,
  high,
  lean: 0,
  on: 0,
  turn: 0,
});
// For as long as it is wound up: 1, then dying away.
const wound = (t: number, long: number): number =>
  t < 0 ? 0 : 1 - smooth(long - 1.2, long, t);
// How far something wound for `long` has gone at `pace`, slowing as it runs down.
const gone = (t: number, long: number, pace: number): number => {
  const u = Math.max(0, Math.min(long, t));
  const slowing = Math.max(0, u - (long - 1.2));
  return pace * (u - (slowing * slowing) / 2.4);
};

const fallsAt = 6.4;

export const antics: Readonly<
  Record<Antic, (t: number, time: number, foot: number) => Doing>
> = {
  // Foot by foot, from side to side.
  march(t, _time, foot) {
    const much = wound(t, 7);
    const step = t * 7.5;
    return {
      ...still(foot + Math.abs(Math.sin(step)) * 0.012 * much),
      lean: Math.sin(step) * 0.13 * much,
      on: gone(t, 7, 0.16),
      turn: Math.sin(step) * 0.1 * much,
    };
  },
  nod(t, _time, foot) {
    const much = wound(t, 6);
    return {
      ...still(foot),
      about: across,
      lean: Math.sin(t * 3.4) * 0.12 * much,
      turn: Math.sin(t * 1.1) * 0.4 * much,
    };
  },
  rock(t, _time, foot) {
    const much = wound(t, 6);
    return {
      ...still(foot + Math.abs(Math.sin(t * 2.6)) * 0.014 * much),
      lean: Math.sin(t * 2.6) * 0.2 * much,
      turn: Math.sin(t * 1.3) * 0.16 * much,
    };
  },
  // Round in a ring, on its wheels.
  roll(t, _time, foot) {
    const far = gone(t, 8, 0.42);
    const ring = 0.36;
    const round = far / ring;
    return {
      ...still(foot),
      by: ring * (1 - Math.cos(round)),
      on: ring * Math.sin(round),
      turn: round,
    };
  },
  // Humming upright; it wanders, wobbles, and goes over.
  spin(t, _time, foot) {
    const down = smooth(fallsAt - 1.4, fallsAt, t);
    const lean = 0.05 + down * 1.13;
    const u = Math.max(0, Math.min(fallsAt, t));
    const round = 26 * (u - (u * u) / (2.3 * fallsAt));
    const wander = u * 0.55;
    return {
      about: across,
      by: 0.12 * (1 - Math.cos(wander)),
      high: foot * Math.cos(lean) + 0.1 * Math.sin(lean),
      lean,
      on: 0.12 * Math.sin(wander),
      turn: round,
    };
  },
};
