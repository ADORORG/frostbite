import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

import { between, dice, hiss, rattle, roar } from "./grains.ts";

// The second quest's sounds. On the road: a diesel engine, each cylinder thumping by itself with iron ringing after it, slow, driven and
// flat out; the tyres letting go, a crash, a shot of speed, a can of diesel glugging in; rain, sleet, hail and wind going by; thunder. In the
// Lair: a guard's spell bursting, lamps, locks and lifts, a pump choking, a core going, the roof folding back, and thirty metres of rocket.
// And Defu's voice: smooth, low, sure of itself.
const motor = dice(71);
const sky = dice(72);
const iron = dice(73);

// So many strokes of the engine in a third of a second, each a thump and a knock, no two quite alike.
const strokes = (count: number, low: number, loud: number): Effect =>
  Array.from({ length: count }, (_, k): Effect => {
    const at = (k / count) * 0.34 + motor() * 0.006;
    const hard = k % 4 === 0 ? 1.25 : 0.85 + 0.2 * motor();
    return [
      tone(
        "sawtooth",
        low * between(motor, 1.5, 1.8),
        low * 0.7,
        0.045,
        0.16 * loud * hard,
        at,
      ),
      tone("sine", low * 1.4, low * 0.6, 0.06, 0.24 * loud * hard, at),
      tone("noise", 0, 0, 0.012, 0.07 * loud * hard, at),
      tone(
        "square",
        between(motor, 380, 620),
        300,
        0.01,
        0.018 * loud,
        at + 0.012,
      ),
    ];
  }).flat();

export const roads = {
  engineA: strokes(5, 46, 0.75),
  engineB: strokes(5, 49, 0.75),
  driveA: strokes(8, 58, 0.85),
  driveB: strokes(8, 62, 0.85),
  flatOutA: strokes(12, 78, 0.95),
  flatOutB: strokes(12, 84, 0.95),
  sputter: [
    ...strokes(2, 40, 0.8),
    ...hiss(
      iron,
      { at: 0.1, fall: 0.2, gain: 0.05, long: 0.25, rise: 0.05 },
      8,
    ),
  ],
  skid: [
    tone("sawtooth", 940, 700, 0.5, 0.05),
    tone("sawtooth", 1_015, 760, 0.46, 0.045, 0.02),
    ...hiss(
      iron,
      { at: 0, fall: 0.25, gain: 0.12, long: 0.55, rise: 0.02 },
      16,
    ),
  ],
  crash: [
    tone("noise", 0, 0, 0.07, 0.42),
    tone("sine", 140, 38, 0.4, 0.5),
    ...rattle(iron, { at: 0.03, gain: 0.14, long: 0.6 }, 500, 3_200, 26),
  ],
  boost: [
    tone("sawtooth", 160, 720, 0.5, 0.13),
    tone("sine", 320, 1_440, 0.5, 0.12, 0.03),
    ...hiss(sky, { at: 0, fall: 0.4, gain: 0.14, long: 0.75, rise: 0.08 }, 22),
  ],
  can: [
    ...[0, 0.11, 0.21, 0.3, 0.38].map((at, k) =>
      tone("sine", 210 + k * 42, 330 + k * 60, 0.09, 0.24, at),
    ),
    tone("triangle", 660, 990, 0.2, 0.14, 0.46),
  ],
  coin: [
    tone("square", 988, 988, 0.06, 0.07),
    tone("square", 1_319, 1_319, 0.2, 0.07, 0.06),
  ],
  box: [
    ...[0, 4, 7, 12, 16].map((step, k) =>
      tone(
        "triangle",
        392 * 2 ** (step / 12),
        392 * 2 ** (step / 12),
        0.12,
        0.16,
        k * 0.055,
      ),
    ),
    ...rattle(iron, { at: 0.05, gain: 0.06, long: 0.4 }, 2_000, 6_000, 14),
  ],
  rainA: hiss(sky, { at: 0, fall: 0.3, gain: 0.055, long: 1, rise: 0.3 }, 30),
  rainB: hiss(sky, { at: 0, fall: 0.3, gain: 0.055, long: 1, rise: 0.3 }, 30),
  hailing: rattle(sky, { at: 0, gain: 0.075, long: 1 }, 1_600, 5_400, 34),
  wind: roar(
    sky,
    { at: 0, fall: 0.5, gain: 0.09, long: 1.3, rise: 0.5 },
    140,
    620,
    26,
  ),
  thunder: [
    tone("noise", 0, 0, 0.09, 0.4),
    ...roar(
      sky,
      { at: 0.05, fall: 0.8, gain: 0.34, long: 2.6, rise: 0.05 },
      32,
      210,
      70,
    ),
  ],
  freed: [
    tone("sawtooth", 500, 160, 0.16, 0.1),
    ...[0, 5, 9, 12].map((step, k) =>
      tone(
        "sine",
        660 * 2 ** (step / 12),
        700 * 2 ** (step / 12),
        0.2,
        0.16,
        0.12 + k * 0.07,
      ),
    ),
  ],
  lamp: [
    ...hiss(iron, { at: 0, fall: 0.2, gain: 0.1, long: 0.35, rise: 0.04 }, 10),
    tone("sine", 784, 784, 0.6, 0.18, 0.08),
  ],
  lampsOut: [
    ...hiss(iron, { at: 0, fall: 0.4, gain: 0.12, long: 0.6, rise: 0.02 }, 18),
    tone("triangle", 330, 196, 0.5, 0.2),
  ],
  key: [
    tone("triangle", 1_175, 1_175, 0.12, 0.16),
    tone("triangle", 1_568, 1_568, 0.14, 0.16, 0.1),
    tone("sine", 2_349, 2_349, 0.5, 0.12, 0.2),
  ],
  answer: [
    tone("sine", 659, 659, 0.14, 0.2),
    tone("sine", 880, 880, 0.14, 0.2, 0.12),
    tone("sine", 1_319, 1_319, 0.4, 0.2, 0.24),
  ],
  wrong: [
    tone("sawtooth", 196, 185, 0.22, 0.16),
    tone("sawtooth", 147, 131, 0.4, 0.18, 0.2),
  ],
  lift: [
    tone("sine", 110, 330, 2.6, 0.2),
    tone("triangle", 165, 495, 2.6, 0.1),
    ...hiss(sky, { at: 0, fall: 0.8, gain: 0.05, long: 2.8, rise: 0.8 }, 84),
  ],
  pump: [
    tone("sawtooth", 180, 40, 1.1, 0.24),
    tone("noise", 0, 0, 0.16, 0.34, 0.1),
    ...rattle(iron, { at: 0.2, gain: 0.12, long: 1.1 }, 300, 1_600, 22),
    ...hiss(
      iron,
      { at: 0.5, fall: 0.8, gain: 0.12, long: 1.3, rise: 0.05 },
      39,
    ),
  ],
  core: [
    tone("sine", 1_800, 120, 0.5, 0.2),
    tone("noise", 0, 0, 0.5, 0.36, 0.06),
    tone("sine", 90, 34, 1, 0.5, 0.06),
    ...rattle(iron, { at: 0.12, gain: 0.12, long: 1 }, 2_200, 7_000, 30),
  ],
  roof: [
    ...roar(
      iron,
      { at: 0, fall: 0.6, gain: 0.26, long: 2.8, rise: 0.2 },
      40,
      240,
      80,
    ),
    ...[0, 0.5, 1, 1.5, 2].map((at) => tone("sawtooth", 72, 96, 0.4, 0.1, at)),
    tone("square", 740, 740, 0.24, 0.08, 0.2),
    tone("square", 740, 740, 0.24, 0.08, 0.7),
    tone("square", 740, 740, 0.24, 0.08, 1.2),
  ],
  rocketA: roar(
    sky,
    { at: 0, fall: 0.3, gain: 0.4, long: 1.1, rise: 0.2 },
    28,
    300,
    70,
  ),
  rocketB: [
    ...roar(
      sky,
      { at: 0, fall: 0.3, gain: 0.4, long: 1.1, rise: 0.2 },
      26,
      340,
      70,
    ),
    tone("sine", 44, 36, 1.1, 0.4),
  ],
  shipBy: [
    tone("sine", 180, 420, 1.4, 0.14),
    tone("sine", 420, 130, 1.8, 0.14, 1.3),
    ...roar(
      sky,
      { at: 0, fall: 0.8, gain: 0.18, long: 3.2, rise: 0.35 },
      60,
      420,
      60,
    ),
  ],
  // A find held up to the light, and put away in the backpack.
  examine: [
    tone("sine", 523, 784, 0.35, 0.12),
    tone("triangle", 1_047, 1_568, 0.6, 0.06, 0.08),
    ...hiss(iron, { at: 0, fall: 0.5, gain: 0.04, long: 0.6, rise: 0.2 }, 18),
  ],
  stash: [
    ...hiss(iron, { at: 0, fall: 0.6, gain: 0.13, long: 0.3, rise: 0.1 }, 10),
    tone("sine", 420, 160, 0.16, 0.24, 0.18),
    tone("triangle", 880, 660, 0.12, 0.08, 0.26),
  ],
  // Defu.
  defu: [
    tone("sine", 233, 311, 0.35, 0.14),
    tone("triangle", 466, 622, 0.35, 0.07, 0.03),
    tone("sine", 311, 233, 0.5, 0.1, 0.32),
  ],
  defuA: [
    tone("triangle", 277, 311, 0.09, 0.13),
    tone("sine", 554, 622, 0.09, 0.05),
  ],
  defuB: [
    tone("triangle", 311, 262, 0.085, 0.13),
    tone("sine", 622, 523, 0.085, 0.05),
  ],
  defuC: [
    tone("triangle", 294, 349, 0.1, 0.13),
    tone("sine", 587, 698, 0.1, 0.05),
  ],
} as const satisfies Record<string, Effect>;
