import {
  commonEffects,
  tone,
  type Effect,
} from "@frostbite/game-sdk/audio/effects";
import type { Track } from "@frostbite/game-sdk/audio/tracks";

// The game's sound, as data: an icy loop (E minor, C, A minor, B minor) and the effects. Nothing here is a file; the SDK plays it with the
// browser's own audio. The crystal's three rising notes are the confirm motif, heard only when a crystal is taken.
const rest = (count: number): null[] =>
  Array.from({ length: count }, () => null);
const spaced = (notes: readonly number[]): (number | null)[] =>
  notes.flatMap((note) => [note, null]);

export const track: Track = {
  name: "frost-run",
  tempo: 112,
  voices: [
    {
      gain: 0.2,
      hold: 1.6,
      notes: [
        40,
        null,
        null,
        null,
        40,
        null,
        47,
        null,
        48,
        null,
        null,
        null,
        48,
        null,
        43,
        null,
        45,
        null,
        null,
        null,
        45,
        null,
        40,
        null,
        47,
        null,
        null,
        null,
        47,
        null,
        50,
        null,
      ],
      wave: "triangle",
    },
    {
      gain: 0.055,
      hold: 1.2,
      notes: spaced([
        76, 79, 83, 79, 72, 76, 79, 76, 69, 72, 76, 72, 71, 74, 78, 74,
      ]),
      wave: "square",
    },
    {
      gain: 0.06,
      hold: 7,
      notes: [59, ...rest(7), 60, ...rest(7), 57, ...rest(7), 62, ...rest(7)],
      wave: "sine",
    },
  ],
};

export const effects = {
  // The heroes' voices: a syllable low, middling and high, each in its own tone.
  hrimmLow: [tone("sawtooth", 82, 92, 0.13, 0.12)],
  hrimmMid: [tone("sawtooth", 98, 110, 0.13, 0.12)],
  hrimmHigh: [tone("sawtooth", 117, 131, 0.13, 0.12)],
  lumenLow: [tone("triangle", 207, 232, 0.09, 0.2)],
  lumenMid: [tone("triangle", 247, 277, 0.09, 0.2)],
  lumenHigh: [tone("triangle", 294, 329, 0.09, 0.2)],
  nibLow: [tone("square", 493, 552, 0.06, 0.05)],
  nibMid: [tone("square", 587, 657, 0.06, 0.05)],
  nibHigh: [tone("square", 699, 783, 0.06, 0.05)],
  pipLow: [tone("sine", 554, 620, 0.07, 0.16)],
  pipMid: [tone("sine", 659, 738, 0.07, 0.16)],
  pipHigh: [tone("sine", 784, 878, 0.07, 0.16)],
  voltLow: [tone("square", 277, 310, 0.05, 0.05)],
  voltMid: [tone("square", 330, 370, 0.05, 0.05)],
  voltHigh: [tone("square", 393, 440, 0.05, 0.05)],

  bolt: [tone("square", 1400, 700, 0.09, 0.2)],
  breakOpen: [
    tone("noise", 0, 0, 0.2, 0.3),
    tone("triangle", 1200, 600, 0.15, 0.25),
  ],
  burst: [tone("noise", 0, 0, 0.18, 0.28)],
  cheer: [
    tone("square", 880, 1180, 0.07, 0.07),
    tone("square", 740, 1050, 0.08, 0.07, 0.07),
    tone("square", 990, 1320, 0.07, 0.06, 0.15),
    tone("square", 830, 1240, 0.09, 0.06, 0.22),
  ],
  clink: [
    tone("sine", 2300, 1700, 0.07, 0.08),
    tone("sine", 3100, 2500, 0.05, 0.05, 0.03),
  ],
  crush: [tone("noise", 0, 0, 0.12, 0.3), tone("square", 200, 400, 0.08, 0.2)],
  crystal: [
    tone("square", 988, 988, 0.06, 0.32),
    tone("square", 1319, 1319, 0.06, 0.32, 0.06),
    tone("triangle", 1976, 1976, 0.2, 0.3, 0.12),
  ],
  dart: [tone("sine", 2400, 1800, 0.25, 0.12)],
  egg: [
    tone("triangle", 523, 659, 0.08, 0.4),
    tone("triangle", 784, 784, 0.12, 0.35, 0.08),
  ],
  freeHit: [
    tone("triangle", 880, 440, 0.2, 0.3),
    tone("sine", 1320, 1760, 0.15, 0.2, 0.05),
  ],
  grow: [
    tone("sawtooth", 110, 440, 0.45, 0.3),
    tone("square", 220, 880, 0.45, 0.12),
  ],
  hit: [tone("sawtooth", 260, 90, 0.3, 0.4), tone("noise", 0, 0, 0.18, 0.3)],
  hop: [tone("square", 300, 620, 0.1, 0.2)],
  key: [
    tone("sine", 1568, 1568, 0.25, 0.4),
    tone("sine", 2093, 2093, 0.3, 0.25, 0.05),
  ],
  land: [tone("noise", 0, 0, 0.06, 0.1)],
  lantern: [
    tone("sine", 784, 784, 0.4, 0.2),
    tone("sine", 1175, 1175, 0.5, 0.18, 0.1),
    tone("triangle", 1568, 1568, 0.7, 0.14, 0.2),
  ],
  lose: commonEffects.lose,
  milestone: commonEffects.good,
  roll: [tone("triangle", 200, 500, 0.2, 0.25)],
  roundClear: commonEffects.win,
  roundStart: commonEffects.start,
  select: commonEffects.click,
  shatter: [
    tone("noise", 0, 0, 0.12, 0.25),
    tone("square", 1800, 900, 0.08, 0.15),
  ],
  splash: [tone("noise", 0, 0, 0.35, 0.3), tone("sine", 400, 120, 0.3, 0.25)],
  start: commonEffects.start,
  stepLeft: [tone("noise", 0, 0, 0.035, 0.05)],
  stepRight: [tone("noise", 0, 0, 0.045, 0.04)],
  tick: [tone("square", 880, 880, 0.05, 0.15)],
  vision: [
    tone("sine", 660, 1320, 0.5, 0.25),
    tone("sine", 990, 1980, 0.5, 0.15, 0.1),
  ],
  whale: [
    tone("noise", 0, 0, 0.7, 0.32),
    tone("sine", 190, 70, 0.9, 0.3),
    tone("triangle", 320, 210, 0.8, 0.14, 0.12),
  ],
  win: [...commonEffects.win, tone("triangle", 1568, 2093, 0.4, 0.25, 0.45)],
} as const satisfies Record<string, Effect>;

export type EffectName = keyof typeof effects;
