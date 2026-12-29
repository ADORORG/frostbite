import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

import {
  between,
  bubbles,
  crackle,
  dice,
  hiss,
  rattle,
  roar,
} from "./grains.ts";

// The workings of the Depths: the relic core's great rings grinding round and going home, its heart thudding; the sanctum's gate coming
// down its chains, slamming, and being smashed; the floor giving way; and the small bright things, plasma popping and gems ringing.
const heave = dice(61);
const chain = dice(62);
const wreck = dice(63);
const ground = dice(64);

// Struck iron: a few notes that do not belong together, dying away at different speeds.
const iron = (low: number, loud: number, long: number, at = 0): Effect =>
  [1, 1.51, 2.09, 2.76, 3.87, 5.4].map((partial, k) =>
    tone(
      k < 2 ? "triangle" : "sine",
      low * partial,
      low * partial * 0.992,
      long / (1 + k * 0.55),
      (loud * 0.34) / (1 + k * 0.6),
      at + k * 0.001,
    ),
  );

export const works = {
  grind: [
    ...roar(
      heave,
      { at: 0, fall: 0.12, gain: 0.26, long: 2.1, rise: 0.12 },
      38,
      260,
      110,
    ),
    ...rattle(heave, { at: 0.05, gain: 0.08, long: 2 }, 500, 2_600, 70),
    ...[0, 0.7, 1.4].flatMap((at) => [
      tone("sawtooth", 58, 74, 0.55, 0.12, at),
      tone("sawtooth", 61.5, 79, 0.55, 0.1, at),
    ]),
  ],
  clunk: [
    tone("noise", 0, 0, 0.04, 0.34),
    tone("sine", 118, 34, 0.7, 0.55),
    ...iron(104, 0.8, 1.7),
    ...rattle(wreck, { at: 0.1, gain: 0.08, long: 0.6 }, 700, 2_400, 14),
  ],
  // The heart of the core, twice.
  heart: [
    tone("sine", 74, 38, 0.2, 0.5),
    tone("sine", 62, 34, 0.22, 0.32, 0.24),
    tone("sine", 74, 38, 0.2, 0.5, 0.78),
    tone("sine", 62, 34, 0.22, 0.32, 1.02),
  ],
  chain: [
    ...Array.from({ length: 13 }, (_, k) =>
      iron(between(chain, 420, 720), 0.16, 0.12, k * 0.045 + chain() * 0.02),
    ).flat(),
    ...iron(150, 0.4, 0.5, 0.6),
    ...roar(
      chain,
      { at: 0, fall: 0.3, gain: 0.1, long: 0.6, rise: 0.2 },
      50,
      240,
      20,
    ),
  ],
  slam: [
    tone("noise", 0, 0, 0.07, 0.42),
    tone("sine", 132, 30, 0.9, 0.62),
    ...iron(86, 0.95, 2.1),
    ...iron(131, 0.5, 1.4, 0.03),
    ...rattle(wreck, { at: 0.12, gain: 0.12, long: 0.9 }, 500, 2_600, 26),
  ],
  smashed: [
    tone("noise", 0, 0, 0.06, 0.4),
    ...iron(98, 0.7, 1.5),
    ...iron(163, 0.45, 1.1, 0.08),
    ...iron(121, 0.4, 1.2, 0.42),
    ...roar(
      wreck,
      { at: 0, fall: 0.8, gain: 0.2, long: 0.9, rise: 0.03 },
      48,
      480,
      46,
    ),
    ...rattle(wreck, { at: 0.2, gain: 0.13, long: 1.1 }, 500, 3_000, 30),
  ],
  // The floor going: a crack, then stone tumbling away and away below.
  floor: [
    tone("noise", 0, 0, 0.05, 0.36),
    tone("sine", 88, 28, 1.3, 0.5),
    ...roar(
      ground,
      { at: 0, fall: 0.7, gain: 0.24, long: 1.7, rise: 0.05 },
      36,
      320,
      92,
    ),
    ...rattle(ground, { at: 0.1, gain: 0.17, long: 1.9 }, 380, 2_400, 60),
  ],
  fell: [
    tone("sine", 620, 110, 0.5, 0.2),
    ...hiss(ground, { at: 0, fall: 0.4, gain: 0.05, long: 0.5, rise: 0.5 }, 9),
    ...rattle(ground, { at: 0.62, gain: 0.16, long: 0.45 }, 700, 2_800, 16),
  ],
  land: [tone("sine", 128, 36, 0.13, 0.36), tone("noise", 0, 0, 0.02, 0.09)],
  // A mote bursting: a wet little pop and its sparkle.
  plasma: [
    tone("sine", 640, 1_750, 0.045, 0.16),
    tone("noise", 0, 0, 0.006, 0.12),
    ...bubbles(ground, { at: 0.015, gain: 0.055, long: 0.12 }, 1_400, 3_600, 6),
  ],
  shard: [
    tone("sine", 1_568, 1_566, 0.5, 0.13),
    tone("sine", 2_349, 2_346, 0.42, 0.1, 0.05),
    tone("sine", 3_136, 3_133, 0.5, 0.08, 0.1),
    tone("sine", 4_186, 4_180, 0.6, 0.05, 0.16),
    ...crackle(ground, { at: 0, gain: 0.03, long: 0.2 }, 5),
  ],
  // Its own heart, when there is little left in it.
  lowLife: [
    tone("sine", 92, 46, 0.13, 0.4),
    tone("sine", 78, 40, 0.15, 0.28, 0.2),
  ],
} as const satisfies Record<string, Effect>;
