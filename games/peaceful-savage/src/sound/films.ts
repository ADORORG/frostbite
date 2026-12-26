import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

import { between, crackle, dice, hiss, rattle } from "./grains.ts";

// What is heard under the films and the relics' small scenes, and when something is held up close or put away.
const chord = (
  notes: readonly number[],
  long: number,
  gain: number,
  at = 0,
): Effect =>
  notes.flatMap((note, k) => [
    tone("sine", note, note * 1.004, long, gain, at + k * 0.07),
    tone(
      "triangle",
      note * 2,
      note * 1.996,
      long * 0.8,
      gain * 0.22,
      at + k * 0.07,
    ),
  ]);
const strike = (note: number, gain: number): Effect =>
  [1, 2.01, 2.76, 4.1].map((over, k) =>
    tone(
      "sine",
      note * over,
      note * over * 0.998,
      1.8 / (k + 1),
      gain / (k * 1.6 + 1),
    ),
  );
const storm = (): Effect => {
  const roll = dice(4_117);
  return [
    ...hiss(roll, { at: 0, gain: 0.03, long: 1.2 }, 16),
    ...crackle(roll, { at: 0, gain: 0.09, long: 1.2 }, 26),
    ...Array.from({ length: 12 }, () =>
      tone(
        "square",
        between(roll, 900, 3_600),
        between(roll, 300, 1_800),
        0.02,
        0.03,
        between(roll, 0, 1.1),
      ),
    ),
  ];
};
const slide = (): Effect => {
  const roll = dice(733);
  return [
    ...hiss(roll, { at: 0, fall: 0.6, gain: 0.03, long: 1.9, rise: 0.4 }, 22),
    ...rattle(roll, { at: 0.1, gain: 0.03, long: 1.7 }, 90, 240, 22),
    tone("sine", 62, 48, 1.8, 0.16),
  ];
};
const chug = (): Effect => {
  const roll = dice(90);
  return Array.from({ length: 8 }, (_, k) => k * 0.19).flatMap((at, k) => [
    ...hiss(roll, { at, gain: k % 4 === 0 ? 0.06 : 0.035, long: 0.12 }, 4),
    tone("sine", 92, 60, 0.08, 0.1, at),
  ]);
};
const whoosh = (): Effect => {
  const roll = dice(51);
  return [
    ...hiss(roll, { at: 0, fall: 0.5, gain: 0.045, long: 0.8, rise: 0.45 }, 12),
    tone("sine", 240, 780, 0.55, 0.07),
  ];
};
const threads = (): Effect =>
  Array.from({ length: 14 }, (_, k) =>
    tone(
      "triangle",
      [523, 659, 784, 988, 1_175][(k * 3) % 5] ?? 523,
      [523, 659, 784, 988, 1_175][(k * 3) % 5] ?? 523,
      0.16,
      0.05,
      k * 0.125,
    ),
  );

export const forFilms = {
  choir: chord([196, 247, 294, 392, 494], 2.6, 0.06),
  chug: chug(),
  drip: [
    tone("sine", 620, 1_500, 0.05, 0.16),
    tone("sine", 420, 900, 0.05, 0.08, 0.05),
  ],
  engine: Array.from({ length: 16 }, (_, k) =>
    tone("sawtooth", 58 + (k % 2) * 9, 52, 0.11, 0.05, k * 0.1),
  ),
  // Lifted into the light, and put away.
  examine: [
    tone("sine", 392, 784, 0.22, 0.12),
    tone("triangle", 1_175, 1_175, 0.3, 0.07, 0.14),
    tone("triangle", 1_568, 1_568, 0.35, 0.05, 0.22),
  ],
  key: [tone("square", 720, 720, 0.07, 0.07)],
  keyLong: [tone("square", 720, 720, 0.26, 0.07)],
  sigh: [
    tone("sine", 147, 98, 2.2, 0.16),
    tone("triangle", 220, 139, 2, 0.05, 0.1),
  ],
  slide: slide(),
  stash: [
    tone("sine", 700, 260, 0.18, 0.12),
    tone("noise", 0, 0, 0.09, 0.05, 0.1),
    tone("triangle", 523, 523, 0.1, 0.09, 0.22),
  ],
  storm: storm(),
  strike: strike(392, 0.14),
  threads: threads(),
  tick: [
    tone("triangle", 1_900, 1_200, 0.02, 0.1),
    tone("triangle", 1_300, 900, 0.02, 0.06, 0.37),
  ],
  whale: [
    tone("sine", 210, 520, 1.1, 0.09),
    tone("sine", 520, 170, 1.5, 0.08, 1),
    tone("triangle", 105, 260, 1.1, 0.04),
  ],
  whistle: [
    tone("sine", 622, 630, 0.55, 0.08),
    tone("sine", 784, 792, 0.55, 0.07),
    tone("sine", 622, 610, 0.3, 0.06, 0.6),
  ],
  whoosh: whoosh(),
} as const satisfies Record<string, Effect>;
