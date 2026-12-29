import {
  commonEffects,
  tone,
  type Effect,
} from "@frostbite/game-sdk/audio/effects";
import type { Track, Voice, Wave } from "@frostbite/game-sdk/audio/tracks";

import type { Theme } from "./roster/looks.ts";

// The show's sound, all as data the SDK plays with the browser's own audio: the arena's walk-in loop, a theme for every wrestler (built
// from their genre, tempo and key, so 259 entrances sound like 259 people), and the night's effects (the bell, a hit, a slam, the
// count, a finisher's roar, the crowd's pop).

const rest = (count: number): null[] =>
  Array.from({ length: count }, () => null);

export const track: Track = {
  name: "ww3-arena",
  tempo: 116,
  voices: [
    {
      gain: 0.22,
      hold: 1.5,
      notes: [
        40,
        ...rest(3),
        40,
        ...rest(1),
        43,
        ...rest(1),
        45,
        ...rest(3),
        43,
        ...rest(3),
      ],
      wave: "triangle",
    },
    {
      gain: 0.07,
      hold: 1,
      notes: [
        64,
        null,
        67,
        null,
        71,
        null,
        69,
        null,
        67,
        null,
        64,
        null,
        62,
        null,
        64,
        null,
      ],
      wave: "square",
    },
  ],
};

// A genre's shape: the steps of its bass (offsets from the root), its lead (offsets an octave up), and the waves they play on.
const shapes: Readonly<
  Record<
    string,
    readonly [
      readonly (number | null)[],
      readonly (number | null)[],
      Wave,
      Wave,
    ]
  >
> = {
  chiptune: [
    [0, null, 0, 12, 0, null, 7, null],
    [12, 16, 19, 24, 19, 16, 12, 7],
    "square",
    "square",
  ],
  country: [
    [0, null, 7, null, 0, null, 7, 5],
    [12, null, 14, 16, null, 14, 12, null],
    "triangle",
    "sawtooth",
  ],
  doom: [
    [0, null, null, null, -2, null, null, null],
    [12, null, 11, null, 7, null, null, null],
    "sawtooth",
    "sawtooth",
  ],
  jazz: [
    [0, 4, 7, 9, 10, 9, 7, 4],
    [16, null, 14, null, 12, 11, null, 9],
    "triangle",
    "sine",
  ],
  metal: [
    [0, 0, 12, 0, 0, 10, 0, 7],
    [12, 15, 17, 18, 17, 15, 12, 10],
    "sawtooth",
    "sawtooth",
  ],
  orchestral: [
    [0, null, 7, null, 5, null, 3, null],
    [12, 14, 15, 19, 17, 15, 14, 12],
    "triangle",
    "sine",
  ],
  pop: [
    [0, null, 0, null, 5, null, 7, null],
    [12, 16, 19, 16, 17, 21, 19, 16],
    "triangle",
    "square",
  ],
  rock: [
    [0, 0, 0, 0, 5, 5, 7, 7],
    [12, null, 15, 17, null, 15, 12, null],
    "sawtooth",
    "square",
  ],
  shanty: [
    [0, null, 7, null, 5, null, 7, null],
    [12, 12, 14, 15, 14, 12, 10, 12],
    "triangle",
    "square",
  ],
  synthwave: [
    [0, 0, 12, 0, 3, 3, 15, 3],
    [19, null, 17, null, 15, null, 14, 12],
    "sawtooth",
    "square",
  ],
  trap: [
    [0, null, null, 0, null, null, 3, null],
    [24, null, 22, 19, null, 22, 24, null],
    "sine",
    "square",
  ],
};
const kinOf: Readonly<Record<string, string>> = {
  ambient: "orchestral",
  disco: "pop",
  dnb: "synthwave",
  drill: "trap",
  dubstep: "trap",
  eurodance: "pop",
  funk: "jazz",
  grunge: "rock",
  hyperpop: "chiptune",
  industrial: "metal",
  lofi: "jazz",
  march: "orchestral",
  mariachi: "country",
  polka: "country",
  punk: "rock",
  ska: "pop",
  surf: "rock",
  swing: "jazz",
  taiko: "doom",
};

export function themeTrack(name: string, theme: Theme): Track {
  const family =
    shapes[theme.genre] ??
    shapes[kinOf[theme.genre] ?? "rock"] ??
    shapes["rock"];
  const [bass, lead, low, high] = family ?? [[0], [12], "triangle", "square"];
  const root = theme.root;
  const voice = (
    notes: readonly (number | null)[],
    offset: number,
    wave: Wave,
    gain: number,
    hold: number,
  ): Voice => ({
    gain,
    hold,
    notes: notes.map((step) => (step === null ? null : root + offset + step)),
    wave,
  });
  return {
    name: `theme-${name}`,
    tempo: Math.max(70, Math.min(180, theme.tempo)),
    voices: [
      voice(bass, 0, low, 0.2, 1.2),
      voice(
        [...lead, ...lead.map((step) => (step === null ? null : step + 5))],
        12,
        high,
        0.07,
        1,
      ),
    ],
  };
}

export const effects = {
  bell: [
    tone("triangle", 1_480, 1_470, 0.6, 0.35),
    tone("triangle", 1_480, 1_470, 0.6, 0.3, 0.32),
    tone("triangle", 1_480, 1_470, 0.8, 0.3, 0.64),
  ],
  count: [tone("square", 180, 120, 0.12, 0.4), tone("noise", 0, 0, 0.08, 0.3)],
  crowd: [tone("noise", 0, 0, 0.9, 0.18), tone("noise", 0, 0, 0.6, 0.12, 0.3)],
  finisher: [
    tone("sawtooth", 110, 55, 0.5, 0.45),
    tone("noise", 0, 0, 0.8, 0.3, 0.05),
    tone("square", 440, 880, 0.3, 0.2, 0.2),
  ],
  hit: [tone("noise", 0, 0, 0.09, 0.4), tone("square", 220, 90, 0.08, 0.3)],
  milestone: commonEffects.win,
  pick: commonEffects.click,
  slam: [tone("sawtooth", 90, 40, 0.35, 0.5), tone("noise", 0, 0, 0.3, 0.4)],
  start: commonEffects.start,
  // A fence's crackle and a zap's jolt; a headline's alarm; a power-up taken and one let loose; $DUN in and out.
  zap: [
    tone("sawtooth", 1_800, 300, 0.18, 0.28),
    tone("noise", 0, 0, 0.2, 0.25),
  ],
  news: [
    tone("square", 880, 880, 0.12, 0.22),
    tone("square", 660, 660, 0.12, 0.22, 0.14),
    tone("square", 880, 880, 0.16, 0.22, 0.28),
  ],
  power: [
    tone("triangle", 330, 990, 0.35, 0.3),
    tone("noise", 0, 0, 0.3, 0.2, 0.1),
  ],
  coinIn: [
    tone("triangle", 988, 988, 0.08, 0.25),
    tone("triangle", 1_319, 1_319, 0.14, 0.25, 0.08),
  ],
  coinOut: [tone("triangle", 660, 440, 0.2, 0.25)],
  // The three short sounds the speaking box's voices are made of.
  voiceLow: [tone("square", 170, 140, 0.05, 0.07)],
  voiceMid: [tone("square", 215, 190, 0.05, 0.07)],
  voiceHigh: [tone("square", 262, 280, 0.05, 0.06)],
} as const satisfies Record<string, Effect>;

export type EffectName = keyof typeof effects;
