import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

import { crackle, dice, hiss, roar } from "./grains.ts";

// Fire. The dragon's breath catching (a rush of air, then the roar), its breath going on for as long as it is held, a flame dying down, a
// brazier or a vine going up, the soft crackle of what is alight nearby; and the blasts: the charge building in its throat, the bolt
// leaving, and what it does where it lands, from a thump and a ball of fire to the great nova.
const breathes = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    ...roar(
      roll,
      { at: 0, fall: 0.45, gain: 0.2, long: 0.5, rise: 0.3 },
      62,
      640,
      38,
    ),
    ...hiss(roll, { at: 0, fall: 0.45, gain: 0.075, long: 0.5, rise: 0.3 }, 7),
    ...crackle(roll, { at: 0.03, gain: 0.13, long: 0.5 }, 8),
  ];
};
const small = (seed: number): Effect => {
  const roll = dice(seed);
  return [
    ...roar(
      roll,
      { at: 0, fall: 0.5, gain: 0.035, long: 0.6, rise: 0.4 },
      70,
      420,
      12,
    ),
    ...hiss(roll, { at: 0, fall: 0.5, gain: 0.012, long: 0.6, rise: 0.4 }, 4),
    ...crackle(roll, { at: 0, gain: 0.075, long: 0.62 }, 9),
  ];
};
const boom = (
  seed: number,
  loud: number,
  deep: number,
  long: number,
): Effect => {
  const roll = dice(seed);
  return [
    // The crack, the thump that is felt more than heard, then the fire rolling out and falling back in embers.
    tone("noise", 0, 0, 0.05, 0.5 * loud),
    tone("noise", 0, 0, 0.32, 0.2 * loud, 0.01),
    tone("sine", deep * 3.4, deep, long * 0.62, 0.62 * loud),
    tone("triangle", deep * 5, deep * 1.3, long * 0.34, 0.34 * loud, 0.008),
    tone("sawtooth", deep * 4, deep * 0.9, long * 0.24, 0.16 * loud, 0.004),
    ...roar(
      roll,
      { at: 0.02, fall: 0.85, gain: 0.23 * loud, long, rise: 0.04 },
      44,
      520,
      Math.round(62 * long),
    ),
    ...hiss(
      roll,
      { at: 0.02, fall: 0.9, gain: 0.085 * loud, long: long * 0.9, rise: 0.05 },
      Math.round(12 * long),
    ),
    ...crackle(
      roll,
      { at: 0.12, gain: 0.17 * loud, long: long * 1.35 },
      Math.round(26 * long),
    ),
  ];
};

const catching = dice(41);
const going = dice(42);
const charging = dice(43);
const throwing = dice(44);

export const fires = {
  // The breath catching: air drawn, a soft whump, and away.
  fire: [
    tone("sine", 210, 58, 0.22, 0.34, 0.02),
    tone("noise", 0, 0, 0.16, 0.1),
    ...roar(
      catching,
      { at: 0, fall: 0.6, gain: 0.25, long: 0.5, rise: 0.12 },
      58,
      760,
      44,
    ),
    ...hiss(catching, { at: 0, fall: 0.7, gain: 0.1, long: 0.5, rise: 0.1 }, 8),
    ...crackle(catching, { at: 0.05, gain: 0.14, long: 0.5 }, 9),
  ],
  breathA: breathes(1),
  breathB: breathes(2),
  breathC: breathes(3),
  breathEnd: [
    ...roar(
      going,
      { at: 0, fall: 0.95, gain: 0.15, long: 0.45, rise: 0.02 },
      60,
      420,
      22,
    ),
    ...crackle(going, { at: 0.05, gain: 0.1, long: 0.6 }, 7),
  ],
  emberA: small(11),
  emberB: small(12),
  emberC: small(13),
  // A brazier or a curtain of vines going up all at once.
  brazier: [
    tone("sine", 150, 46, 0.4, 0.42, 0.03),
    ...roar(
      dice(21),
      { at: 0, fall: 0.75, gain: 0.26, long: 0.95, rise: 0.1 },
      50,
      620,
      66,
    ),
    ...hiss(
      dice(22),
      { at: 0, fall: 0.8, gain: 0.09, long: 0.8, rise: 0.08 },
      11,
    ),
    ...crackle(dice(23), { at: 0.08, gain: 0.2, long: 1.3 }, 30),
  ],
  // Charging: the growl climbs and the air tightens.
  charging: [
    tone("sawtooth", 62, 176, 0.5, 0.1),
    tone("sine", 124, 352, 0.5, 0.13),
    ...roar(
      charging,
      { at: 0, fall: 0.2, gain: 0.12, long: 0.42, rise: 0.4 },
      70,
      520,
      20,
    ),
    ...crackle(charging, { at: 0, gain: 0.08, long: 0.45 }, 6),
  ],
  // The bolt leaving: a tearing rush going away.
  bolt: [
    tone("sawtooth", 620, 90, 0.32, 0.17),
    tone("sine", 260, 52, 0.36, 0.42),
    tone("noise", 0, 0, 0.09, 0.26),
    ...roar(
      throwing,
      { at: 0, fall: 0.8, gain: 0.24, long: 0.55, rise: 0.03 },
      60,
      900,
      42,
    ),
    ...hiss(
      throwing,
      { at: 0, fall: 0.9, gain: 0.11, long: 0.5, rise: 0.03 },
      8,
    ),
  ],
  boomA: boom(31, 0.86, 38, 1.05),
  boomB: boom(32, 0.9, 34, 1.2),
  nova: [
    tone("sine", 1_150, 2_300, 0.5, 0.07, 0.1),
    tone("sine", 1_725, 3_450, 0.4, 0.05, 0.18),
    ...boom(33, 1, 30, 1.9),
  ],
} as const satisfies Record<string, Effect>;
