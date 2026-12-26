import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

import { bubbles, crackle, dice, hiss, rattle } from "./grains.ts";

// The world going on around the family: crickets and an owl in the wood, wind coming over the grass, the pond at its bank, the front door
// sliding on its track, the tree breathing in the hall; and the voice of each thing a hand can touch.
const cricket = (seed: number, pitch: number): Effect => {
  const roll = dice(seed);
  return Array.from({ length: 3 }, (_, chirp) =>
    Array.from({ length: 4 }, (_unused, k) =>
      tone(
        "sine",
        pitch * (1 + 0.004 * roll()),
        pitch * 0.995,
        0.016,
        0.011 + 0.006 * roll(),
        chirp * 0.21 + k * 0.024,
      ),
    ),
  ).flat();
};
const wind = (seed: number): Effect =>
  hiss(
    dice(seed),
    { at: 0, fall: 0.55, gain: 0.02, long: 3.4, rise: 0.45 },
    44,
  );

export const around = {
  cricketA: cricket(31, 4_150),
  cricketB: cricket(32, 4_420),
  cricketC: cricket(33, 3_900),
  windA: wind(34),
  windB: wind(35),
  owl: [
    tone("sine", 392, 370, 0.34, 0.035),
    tone("sine", 370, 392, 0.12, 0.028, 0.62),
    tone("sine", 392, 349, 0.62, 0.038, 0.8),
  ],
  lapping: [
    ...hiss(
      dice(36),
      { at: 0, fall: 0.7, gain: 0.014, long: 0.9, rise: 0.4 },
      12,
    ),
    ...bubbles(dice(37), { at: 0.1, gain: 0.035, long: 0.8 }, 300, 900, 7),
  ],
  // The tree in the hall: a breath of light through its leaves.
  leaves: Array.from({ length: 7 }, (_, k) =>
    tone(
      "sine",
      [1_047, 1_319, 1_568, 1_760, 2_093, 2_637, 1_568][k] ?? 1_047,
      [1_047, 1_319, 1_568, 1_760, 2_093, 2_637, 1_568][k] ?? 1_047,
      0.7,
      0.013,
      k * 0.13,
    ),
  ),
  // The front door gliding open on its track, and home again.
  doorOpen: [
    tone("sine", 74, 96, 0.5, 0.09),
    ...hiss(
      dice(38),
      { at: 0, fall: 0.5, gain: 0.03, long: 0.55, rise: 0.2 },
      14,
    ),
    tone("sine", 660, 880, 0.16, 0.035, 0.05),
  ],
  doorShut: [
    ...hiss(
      dice(39),
      { at: 0, fall: 0.3, gain: 0.026, long: 0.5, rise: 0.2 },
      13,
    ),
    tone("sine", 110, 58, 0.1, 0.17, 0.5),
    tone("triangle", 420, 300, 0.02, 0.05, 0.5),
  ],
} as const satisfies Record<string, Effect>;

const chime = (notes: readonly number[], gap: number, loud: number): Effect =>
  notes.flatMap((note, k) => [
    tone("sine", note, note, 0.5, loud, k * gap),
    tone("sine", note * 2.76, note * 2.75, 0.12, loud * 0.3, k * gap),
  ]);
const cloth = (seed: number, long: number): Effect =>
  hiss(dice(seed), { at: 0, fall: 0.6, gain: 0.045, long, rise: 0.25 }, 12);
const creak = (from: number, to: number, at = 0): Effect =>
  Array.from({ length: 9 }, (_, k) =>
    tone(
      "sawtooth",
      from + ((to - from) * k) / 8,
      from + ((to - from) * (k + 0.6)) / 8,
      0.03,
      0.014,
      at + k * 0.045,
    ),
  );
const knock = (pitch: number, loud: number, at = 0): Effect => [
  tone("sine", pitch, pitch * 0.55, 0.09, loud, at),
  tone("noise", 0, 0, 0.01, loud * 0.35, at),
];
const flowers = cloth(47, 0.34);
const seat: Effect = [...cloth(41, 0.3), ...knock(78, 0.16, 0.04)];

// A flint struck: two hard clicks and a scrape of sparks.
const struck: Effect = [
  ...knock(1_900, 0.12),
  ...knock(2_200, 0.12, 0.09),
  ...crackle(dice(61), { at: 0.08, gain: 0.1, long: 0.22 }, 14),
];

// What each thing says when it is touched, by its name.
export const voices = {
  "thing-armchair": seat,
  "thing-bench": [...knock(140, 0.14), ...creak(240, 290, 0.05)],
  "thing-bigbed": seat,
  "thing-bluebells": [...flowers, ...chime([1_568, 1_976, 2_349], 0.09, 0.03)],
  "thing-books": [
    ...knock(150, 0.2),
    ...knock(126, 0.16, 0.13),
    ...cloth(42, 0.2),
  ],
  "thing-chair": [
    ...rattle(dice(43), { at: 0, gain: 0.05, long: 0.2 }, 300, 700, 8),
    ...knock(170, 0.14, 0.18),
  ],
  "thing-clock": [0, 0.5, 1].flatMap((at, k) => [
    tone("triangle", k % 2 === 0 ? 1_900 : 1_500, 1_200, 0.012, 0.1, at),
    tone("noise", 0, 0, 0.005, 0.05, at),
  ]),
  "thing-coats": [
    ...cloth(44, 0.42),
    ...rattle(dice(45), { at: 0.1, gain: 0.03, long: 0.2 }, 1_800, 3_000, 5),
  ],
  "thing-couch": seat,
  // The rings run along the pole, and the cloth after them.
  "thing-curtain": [
    ...rattle(dice(46), { at: 0, gain: 0.05, long: 1.15 }, 1_700, 3_200, 30),
    ...cloth(48, 1.3),
  ],
  "thing-drum": [
    tone("sine", 168, 74, 0.34, 0.5),
    tone("noise", 0, 0, 0.018, 0.16),
    tone("sine", 236, 150, 0.16, 0.26, 0.21),
    tone("sine", 168, 74, 0.34, 0.42, 0.4),
  ],
  "thing-fireeast": struck,
  "thing-firewest": struck,
  "thing-fridge": [
    ...knock(92, 0.16),
    tone("sine", 118, 121, 0.9, 0.05, 0.1),
    ...hiss(dice(49), { at: 0.03, gain: 0.03, long: 0.35 }, 9),
  ],
  "thing-globe": rattle(
    dice(50),
    { at: 0, gain: 0.03, long: 0.8 },
    500,
    900,
    16,
  ),
  "thing-hallplant": flowers,
  "thing-ice": [
    ...rattle(dice(51), { at: 0, gain: 0.12, long: 0.5 }, 1_900, 4_200, 15),
    ...knock(210, 0.1, 0.42),
  ],
  "thing-juice": bubbles(
    dice(52),
    { at: 0, gain: 0.13, long: 0.9 },
    260,
    760,
    22,
  ),
  "thing-kaibed": seat,
  "thing-monitor": [
    tone("sine", 440, 880, 0.12, 0.07),
    tone("sine", 1_320, 1_320, 0.2, 0.05, 0.12),
  ],
  "thing-musicbox": chime(
    [1_319, 1_568, 1_760, 1_568, 2_093, 1_760],
    0.19,
    0.075,
  ),
  "thing-photos": [
    ...knock(320, 0.05),
    ...chime([784, 988, 1_175], 0.14, 0.05),
  ],
  "thing-plant": flowers,
  "thing-poppies": flowers,
  "thing-porchchair": seat,
  "thing-porchpod": seat,
  "thing-postbox": [
    ...creak(520, 640),
    ...knock(260, 0.18, 0.42),
    tone("triangle", 1_150, 900, 0.05, 0.05, 0.42),
  ],
  "thing-projector": [
    tone("sine", 96, 132, 0.6, 0.06),
    ...chime([1_047, 1_397, 1_760, 2_093], 0.15, 0.04),
  ],
  "thing-records": [
    ...crackle(dice(53), { at: 0, gain: 0.05, long: 0.5 }, 16),
    tone("triangle", 196, 196, 0.24, 0.1, 0.35),
    tone("triangle", 294, 294, 0.2, 0.08, 0.6),
    tone("triangle", 262, 262, 0.34, 0.09, 0.82),
  ],
  "thing-rocket": [
    ...hiss(
      dice(54),
      { at: 0, fall: 0.6, gain: 0.09, long: 0.9, rise: 0.2 },
      30,
    ),
    tone("sawtooth", 70, 210, 0.8, 0.05),
    tone("sine", 300, 1_100, 0.8, 0.05),
  ],
  "thing-swing": [...creak(300, 420), ...creak(400, 290, 0.6)],
  "thing-tap": [
    ...hiss(
      dice(55),
      { at: 0, fall: 0.3, gain: 0.035, long: 1.1, rise: 0.1 },
      26,
    ),
    ...bubbles(dice(56), { at: 0.05, gain: 0.06, long: 1 }, 500, 1_500, 22),
  ],
  "thing-toaster": [
    ...creak(700, 520),
    tone("triangle", 1_250, 1_900, 0.05, 0.16, 0.44),
    ...rattle(dice(57), { at: 0.44, gain: 0.09, long: 0.12 }, 900, 2_000, 6),
  ],
  "thing-toychest": [
    ...creak(190, 330),
    ...rattle(dice(58), { at: 0.35, gain: 0.06, long: 0.35 }, 600, 2_400, 10),
  ],
  "thing-trafficlight": [
    tone("square", 620, 620, 0.05, 0.05),
    tone("square", 780, 780, 0.05, 0.05, 0.16),
  ],
  "thing-vanity": chime([1_175, 1_480], 0.1, 0.05),
  "thing-wardrobe": [...creak(210, 300), ...cloth(59, 0.4)],
  "thing-whiteboard": Array.from({ length: 4 }, (_, k) =>
    tone("sine", 1_500 + k * 160, 1_900 - k * 90, 0.07, 0.02, k * 0.1),
  ),
  "thing-window": [
    ...hiss(
      dice(60),
      { at: 0, fall: 0.6, gain: 0.04, long: 0.6, rise: 0.3 },
      16,
    ),
    ...knock(300, 0.08),
  ],
  "thing-zorabed": seat,
} as const satisfies Record<`thing-${string}`, Effect>;
