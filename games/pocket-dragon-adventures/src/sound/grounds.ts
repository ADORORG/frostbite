import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

import { bubbles, crackle, dice, hiss, rattle } from "./grains.ts";

// What is underfoot, heard. Paws on stone: a padded knock with claws ticking after it. In water: a slap, a spray, and bubbles running up as
// it closes. On moss, a damp press; on gravel, a crunch of little stones; in the dry grass outside, a brush of stems. Three of each, so no
// two steps in a row are the same; and a splash for coming down in a puddle, or rolling through it.
const stone = (seed: number): Effect => {
  const roll = dice(seed);
  const at = 170 + 40 * roll();
  return [
    tone("sine", at, at * 0.42, 0.055, 0.3),
    tone("triangle", at * 3.1, at * 1.2, 0.018, 0.13),
    tone("noise", 0, 0, 0.012, 0.09),
    // Claws.
    ...[0.018, 0.03, 0.041].map((later) =>
      tone(
        "triangle",
        2_300 + 900 * roll(),
        1_500,
        0.006,
        0.05 + 0.05 * roll(),
        later + 0.006 * roll(),
      ),
    ),
  ];
};
const water = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    tone("sine", 210 + 60 * roll(), 470, 0.09, 0.26, 0.008),
    tone("noise", 0, 0, 0.028, 0.13),
    ...hiss(
      roll,
      { at: 0.01, fall: 0.85, gain: 0.055, long: 0.2, rise: 0.08 },
      7,
    ),
    ...bubbles(roll, { at: 0.02, gain: 0.2, long: 0.26 }, 360, 1_900, 13),
  ];
};
const moss = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    tone("sine", 118 + 22 * roll(), 52, 0.095, 0.26),
    tone("sine", 250 + 60 * roll(), 390, 0.05, 0.05, 0.035),
    ...hiss(roll, { at: 0, fall: 0.8, gain: 0.018, long: 0.09, rise: 0.2 }, 3),
  ];
};
const gravel = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    tone("sine", 128 + 20 * roll(), 58, 0.06, 0.2),
    ...rattle(roll, { at: 0, gain: 0.2, long: 0.075 }, 1_300, 4_200, 13),
    ...rattle(roll, { at: 0.06, gain: 0.11, long: 0.09 }, 1_600, 5_000, 9),
  ];
};
const grass = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    tone("sine", 104 + 14 * roll(), 48, 0.08, 0.2),
    ...hiss(roll, { at: 0, fall: 0.7, gain: 0.034, long: 0.17, rise: 0.35 }, 9),
    ...crackle(roll, { at: 0.01, gain: 0.03, long: 0.12 }, 5),
  ];
};

const plunge = dice(77);
const pouring = dice(78);
const pebble = dice(79);
export const grounds = {
  grassA: grass(1),
  grassB: grass(2),
  grassC: grass(3),
  gravelA: gravel(4),
  gravelB: gravel(5),
  gravelC: gravel(6),
  mossA: moss(7),
  mossB: moss(8),
  mossC: moss(9),
  stoneA: stone(10),
  stoneB: stone(11),
  stoneC: stone(12),
  waterA: water(13),
  waterB: water(14),
  waterC: water(15),
  // Down into a puddle with all its weight: the slap, the crown going up, and the drops coming back.
  splash: [
    tone("sine", 150, 360, 0.16, 0.36, 0.01),
    tone("noise", 0, 0, 0.05, 0.2),
    ...hiss(
      plunge,
      { at: 0.01, fall: 0.85, gain: 0.1, long: 0.42, rise: 0.08 },
      11,
    ),
    ...bubbles(plunge, { at: 0.03, gain: 0.26, long: 0.5 }, 260, 2_200, 30),
    ...bubbles(plunge, { at: 0.42, gain: 0.1, long: 0.4 }, 900, 2_600, 9),
  ],
  // The incubator's green water, turning over.
  bubbling: bubbles(pouring, { at: 0, gain: 0.07, long: 0.9 }, 180, 620, 12),
  // A loose rock kicked: a hard clack and its rattle.
  kick: [
    tone("triangle", 980, 430, 0.02, 0.24),
    tone("noise", 0, 0, 0.01, 0.14),
    ...rattle(pebble, { at: 0.09, gain: 0.12, long: 0.32 }, 900, 2_600, 7),
  ],
} as const satisfies Record<string, Effect>;

// A hoard of coins coming down: the first chinks, a cascade ringing on stone, and the last few spinning to rest.
const chink = dice(91);
const coin = (at: number, loud: number): Effect => {
  const base = 2_100 + 1_900 * chink();
  return [
    tone("sine", base, base * 0.995, 0.09 + 0.12 * chink(), loud, at),
    tone(
      "sine",
      base * 1.52,
      base * 1.51,
      0.05 + 0.06 * chink(),
      loud * 0.6,
      at,
    ),
    tone("triangle", base * 2.31, base * 2.3, 0.02, loud * 0.4, at),
  ];
};
const pour = (many: number, from: number, long: number, loud: number): Effect =>
  Array.from({ length: many }, (_, k) => {
    const u = (k + chink()) / many;
    return coin(
      from + u * long,
      loud *
        (0.35 + 0.65 * chink()) *
        Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)),
    );
  }).flat();

export const hoard = {
  coins: pour(5, 0, 0.28, 0.13),
  // In three parts, played one after another as it comes down.
  coinRainA: [
    tone("sine", 95, 40, 0.5, 0.35),
    ...pour(46, 0, 1.3, 0.1),
    ...hiss(
      dice(92),
      { at: 0.05, fall: 0.4, gain: 0.02, long: 1.2, rise: 0.4 },
      16,
    ),
  ],
  coinRainB: pour(58, 0, 1.5, 0.105),
  coinRainC: [
    ...pour(30, 0, 1.5, 0.085),
    ...Array.from({ length: 9 }, (_, k) =>
      coin(1.35 + 0.09 * k * (1 - k * 0.045), 0.05 * (1 - k / 10)),
    ).flat(),
  ],
} as const satisfies Record<string, Effect>;
