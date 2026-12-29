import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

import {
  between,
  crackle,
  dice,
  type Dice,
  hiss,
  pitch,
  rattle,
} from "./grains.ts";

// The sounds of the place answering: fire catching and burning, wooden blocks knocked together, a ball bounced, earth kicked apart, dry
// leaves round the feet, toys leaping from their chest.
const roar = (
  roll: Dice,
  long: number,
  gain: number,
  many: number,
  at = 0,
): Effect =>
  Array.from({ length: many }, (_, k) => {
    const u = (k + roll()) / many;
    const from = pitch(roll, 58, 360);
    const swell = Math.min(1, u / 0.14) * Math.min(1, (1 - u) / 0.5);
    return tone(
      roll() < 0.4 ? "sawtooth" : roll() < 0.6 ? "triangle" : "sine",
      from * between(roll, 0.85, 1.35),
      from * between(roll, 0.55, 1.05),
      between(roll, 0.07, 0.2),
      Math.max(
        0.002,
        gain * swell * (58 / from) ** 0.45 * between(roll, 0.45, 1),
      ),
      at + u * long,
    );
  });

const burning = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    ...roar(roll, 1.7, 0.03, 34),
    ...hiss(roll, { at: 0, fall: 0.4, gain: 0.014, long: 1.7, rise: 0.3 }, 18),
    ...crackle(roll, { at: 0.05, gain: 0.05, long: 1.6 }, 15),
  ];
};
const clack = (seed: number, note: number): Effect => {
  const roll = dice(seed);
  return [
    tone("triangle", note, note * 0.72, 0.045, 0.22),
    tone("sine", note * 0.5, note * 0.38, 0.06, 0.16),
    ...rattle(roll, { at: 0.02, gain: 0.09, long: 0.16 }, 480, 1_500, 7),
  ];
};
const bounce = (low: number): Effect => [
  tone("sine", low, low * 1.7, 0.09, 0.2),
  tone("sine", low * 2.4, low * 1.8, 0.05, 0.08),
  tone("noise", 0, 0, 0.012, 0.06),
  tone("sine", low * 1.05, low * 1.75, 0.07, 0.07, 0.27),
];
const crumble = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    tone("sine", 104, 52, 0.09, 0.2),
    ...rattle(roll, { at: 0.02, gain: 0.05, long: 0.26 }, 160, 700, 13),
    ...hiss(roll, { at: 0, fall: 0.7, gain: 0.03, long: 0.2 }, 7),
  ];
};
const rustle = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    ...crackle(roll, { at: 0, gain: 0.05, long: 0.34 }, 26),
    ...hiss(roll, { at: 0, fall: 0.6, gain: 0.018, long: 0.3, rise: 0.3 }, 10),
  ];
};

// A toy springs up: a coil let go, its note bending as it shivers, and a little bell with it.
const leap = (note: number): Effect => [
  ...Array.from({ length: 7 }, (_, k) =>
    tone(
      "triangle",
      note * (1 + k * 0.16) * (k % 2 === 0 ? 1.12 : 0.94),
      note * (1.1 + k * 0.17) * (k % 2 === 0 ? 0.94 : 1.12),
      0.05,
      0.13 * 0.8 ** k,
      k * 0.045,
    ),
  ),
  tone("sine", note * 6, note * 6, 0.22, 0.035, 0.05),
];

const catching = dice(70);
export const living = {
  bounceA: bounce(118),
  bounceB: bounce(131),
  clackA: clack(71, 920),
  clackB: clack(72, 760),
  clodA: crumble(73),
  clodB: crumble(74),
  fireA: burning(75),
  fireB: burning(76),
  // It takes, with a rush of air, and then the three notes of something won.
  fireCatch: [
    ...roar(catching, 1.1, 0.13, 62),
    ...hiss(catching, { at: 0, fall: 0.6, gain: 0.1, long: 1, rise: 0.08 }, 34),
    ...crackle(catching, { at: 0.1, gain: 0.09, long: 1.1 }, 34),
    ...[523, 659, 784].map((note, k) =>
      tone("triangle", note, note, 0.3 + k * 0.1, 0.12, 0.35 + k * 0.1),
    ),
  ],
  leapA: leap(196),
  leapB: leap(233),
  leapC: leap(262),
  rustleA: rustle(77),
  rustleB: rustle(78),
} as const satisfies Record<string, Effect>;
