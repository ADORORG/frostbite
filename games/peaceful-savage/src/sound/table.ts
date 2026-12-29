import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

import { bubbles, crackle, dice, hiss } from "./grains.ts";

// The table: teeth going through an apple, a mouthful of something soft, a sip and the swallow after it; and a hug, which is mostly cloth
// and a warm chord hummed very low.
const swallow = (at: number): Effect => [
  tone("sine", 210, 120, 0.07, 0.07, at),
  tone("sine", 150, 260, 0.06, 0.05, at + 0.08),
];
const chews = (seed: number, gain: number, many: number): Effect =>
  [0.34, 0.74, 1.12].flatMap((at, k) =>
    crackle(
      dice(seed + k),
      { at, gain: gain * (1 - k * 0.24), long: 0.1 },
      many,
    ),
  );

export const table = {
  crunch: [
    ...crackle(dice(71), { at: 0, gain: 0.26, long: 0.13 }, 26),
    tone("triangle", 900, 260, 0.03, 0.12),
    ...chews(72, 0.07, 8),
  ],
  hug: [
    ...hiss(
      dice(76),
      { at: 0, fall: 0.6, gain: 0.05, long: 0.5, rise: 0.3 },
      14,
    ),
    ...[196, 247, 294, 392].map((note, k) =>
      tone("sine", note, note, 1.9 - k * 0.12, 0.055, 0.22 + k * 0.09),
    ),
    ...hiss(
      dice(77),
      { at: 1.7, fall: 0.6, gain: 0.026, long: 0.4, rise: 0.3 },
      10,
    ),
  ],
  munch: [
    ...hiss(
      dice(73),
      { at: 0, fall: 0.6, gain: 0.07, long: 0.12, rise: 0.2 },
      7,
    ),
    ...chews(74, 0.035, 6),
  ],
  sip: [
    ...hiss(
      dice(75),
      { at: 0, fall: 0.3, gain: 0.032, long: 0.62, rise: 0.5 },
      16,
    ),
    ...bubbles(dice(78), { at: 0.1, gain: 0.03, long: 0.5 }, 500, 1_100, 5),
    ...swallow(0.95),
  ],
} as const satisfies Record<string, Effect>;
