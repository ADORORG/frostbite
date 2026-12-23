import { tone, type Effect } from "@frostbite/game-sdk/audio/effects";

import { dice, hiss, rattle } from "./grains.ts";

// The coloured stones: heaved up through an iron floor; ground along it, a quarter of a second at a time; the ring of one coming home; the
// three shapes lighting, a note each; the knocking from inside; one cracking open; and what comes out of them, peeping.
const roll = dice(71);
const grind = (low: number): Effect => [
  tone("sawtooth", low, low * 0.86, 0.3, 0.1),
  tone("noise", 0, 0, 0.27, 0.1),
  ...rattle(roll, { at: 0, gain: 0.08, long: 0.26 }, 160, 900, 9),
];
const lights = (note: number): Effect => [
  tone("sine", note, note, 0.9, 0.18),
  tone("sine", note * 2, note * 2.01, 0.7, 0.08, 0.03),
  tone("triangle", note * 3, note * 3, 0.3, 0.03, 0.05),
];
const peep = (from: number): Effect => [
  tone("sine", from, from * 1.5, 0.07, 0.16),
  tone("sine", from * 1.5, from * 1.2, 0.09, 0.14, 0.08),
  tone("triangle", from * 1.25, from * 1.9, 0.1, 0.1, 0.24),
];

export const stones = {
  cracked: [
    tone("noise", 0, 0, 0.07, 0.45),
    tone("sine", 180, 60, 0.4, 0.36),
    ...rattle(roll, { at: 0.03, gain: 0.14, long: 0.5 }, 900, 5_200, 22),
    ...[523, 659, 784, 1_047].map((note, k) =>
      tone("sine", note, note, 0.5, 0.11, 0.08 + k * 0.06),
    ),
  ],
  grindA: grind(74),
  grindB: grind(66),
  heave: [
    tone("sawtooth", 38, 62, 1.4, 0.2),
    tone("sine", 52, 34, 1.5, 0.4),
    ...hiss(roll, { at: 0, fall: 0.6, gain: 0.12, long: 1.4, rise: 0.2 }, 60),
    ...rattle(roll, { at: 0.1, gain: 0.13, long: 1.3 }, 140, 1_100, 30),
    tone("sine", 96, 40, 0.3, 0.5, 1.4),
  ],
  home: [
    tone("sine", 92, 44, 0.3, 0.5),
    tone("noise", 0, 0, 0.09, 0.26),
    ...[392, 523, 784].map((note, k) =>
      tone("sine", note, note, 0.8, 0.17, 0.1 + k * 0.11),
    ),
    tone("triangle", 1_568, 1_568, 0.6, 0.05, 0.42),
  ],
  knocks: [0, 0.16, 0.5, 0.64, 0.95, 1.08, 1.2].flatMap((at, k) => [
    tone("sine", 190 + 14 * k, 120, 0.07, 0.3, at),
    tone("noise", 0, 0, 0.02, 0.16, at),
  ]),
  peepA: peep(1_180),
  peepB: peep(1_400),
  peepC: peep(1_020),
  signA: lights(523),
  signB: lights(659),
  signC: lights(784),
} as const satisfies Record<string, Effect>;
