import {
  commonEffects,
  tone,
  type Effect,
} from "@frostbite/game-sdk/audio/effects";
import type { Track } from "@frostbite/game-sdk/audio/tracks";

// The game's sound, as data: a low, slow loop for the Depths (a droning bass in D minor under a sparse, echoing tune) and the effects of
// the quest: a whoosh of fire, a brazier catching, the chime of a shard, the fizz of plasma (and a rising chime when a nova is ready), the
// boom of a nova, the hum of a rune stone, the sparkle of an egg, a hit, the rumble of the collapse, a wall crumbling, a scroll's chime,
// a relic's bell, the flute's call, a banana's squeak, a shower of coins, footsteps and splashes, and the hatching's bright run of notes.
// Nothing here is a file: the SDK plays it with the browser's audio.
const rest = (count: number): null[] =>
  Array.from({ length: count }, () => null);

export const track: Track = {
  name: "forgotten-depths",
  tempo: 84,
  voices: [
    {
      gain: 0.22,
      hold: 6,
      notes: [38, ...rest(7), 38, ...rest(7), 34, ...rest(7), 36, ...rest(7)],
      wave: "triangle",
    },
    {
      gain: 0.07,
      hold: 2.5,
      notes: [
        62,
        null,
        65,
        null,
        69,
        ...rest(3),
        67,
        null,
        65,
        null,
        64,
        ...rest(3),
        62,
        null,
        69,
        null,
        70,
        ...rest(3),
        69,
        ...rest(7),
      ],
      wave: "sine",
    },
    {
      gain: 0.04,
      hold: 1,
      notes: [
        ...rest(6),
        81,
        null,
        ...rest(6),
        77,
        null,
        ...rest(14),
        76,
        null,
      ],
      wave: "square",
    },
  ],
};

export const effects = {
  brazier: [
    tone("noise", 0, 0, 0.35, 0.3),
    tone("sawtooth", 140, 320, 0.3, 0.18),
  ],
  egg: [
    tone("sine", 880, 1320, 0.15, 0.3),
    tone("sine", 1320, 1760, 0.2, 0.25, 0.12),
    tone("sine", 1760, 2093, 0.3, 0.2, 0.26),
  ],
  fire: [tone("noise", 0, 0, 0.25, 0.22)],
  hatch: commonEffects.win,
  hop: [tone("triangle", 330, 660, 0.14, 0.3)],
  hurt: [tone("sawtooth", 220, 90, 0.25, 0.35), tone("noise", 0, 0, 0.12, 0.2)],
  milestone: commonEffects.good,
  nova: [
    tone("sine", 180, 40, 1.1, 0.45),
    tone("noise", 0, 0, 0.9, 0.35, 0.05),
    tone("sawtooth", 90, 520, 0.5, 0.16, 0.55),
    tone("sine", 1200, 2400, 0.6, 0.12, 0.6),
  ],
  plasma: [tone("sine", 1560, 2340, 0.06, 0.08)],
  charged: [
    tone("sine", 660, 990, 0.12, 0.2),
    tone("sine", 990, 1480, 0.18, 0.18, 0.1),
  ],
  roll: [
    tone("noise", 0, 0, 0.18, 0.18),
    tone("triangle", 260, 160, 0.18, 0.2),
  ],
  rumble: [tone("noise", 0, 0, 0.9, 0.4), tone("sine", 55, 40, 0.9, 0.4)],
  rune: [
    tone("sine", 392, 392, 0.4, 0.25),
    tone("sine", 587, 587, 0.5, 0.2, 0.15),
  ],
  shard: [tone("square", 1320, 1760, 0.07, 0.18)],
  // Footsteps, by the ground: a dull knock on stone, a crunch on gravel, a soft pad on moss and grass, and a splash in a puddle.
  stepStone: [
    tone("noise", 0, 0, 0.05, 0.16),
    tone("sine", 160, 60, 0.08, 0.22),
  ],
  stepGravel: [
    tone("noise", 0, 0, 0.04, 0.2),
    tone("noise", 0, 0, 0.035, 0.16, 0.03),
    tone("noise", 0, 0, 0.03, 0.13, 0.06),
    tone("sine", 120, 70, 0.06, 0.1),
  ],
  stepSoft: [
    tone("noise", 0, 0, 0.08, 0.09),
    tone("sine", 110, 55, 0.09, 0.14),
  ],
  splash: [
    tone("noise", 0, 0, 0.18, 0.26),
    tone("sine", 760, 240, 0.12, 0.14),
    tone("sine", 1300, 420, 0.08, 0.09, 0.05),
    tone("noise", 0, 0, 0.1, 0.12, 0.09),
  ],
  // A loose rock kicked: a hard clack and its rattle.
  kick: [
    tone("square", 900, 500, 0.03, 0.12),
    tone("noise", 0, 0, 0.05, 0.18),
    tone("noise", 0, 0, 0.04, 0.1, 0.12),
    tone("noise", 0, 0, 0.03, 0.07, 0.22),
  ],
  crumble: [
    tone("noise", 0, 0, 1.2, 0.5),
    tone("sine", 70, 30, 1.1, 0.55),
    tone("noise", 0, 0, 0.4, 0.35, 0.3),
    tone("noise", 0, 0, 0.5, 0.3, 0.65),
    tone("sine", 50, 28, 0.8, 0.4, 0.5),
  ],
  scroll: [
    tone("triangle", 523, 784, 0.18, 0.2),
    tone("sine", 1046, 1568, 0.25, 0.14, 0.1),
  ],
  // A relic: a low bell and a rising shimmer. The flute's call: its four notes, then a dragon's distant cry.
  relic: [
    tone("sine", 262, 262, 0.5, 0.22),
    tone("triangle", 784, 1568, 0.35, 0.12, 0.08),
    tone("sine", 1568, 2093, 0.3, 0.08, 0.22),
  ],
  // A banana sent flying: a squeak shooting up and a pop. Coins: a shower of bright blips.
  banana: [
    tone("square", 700, 1900, 0.12, 0.1),
    tone("noise", 0, 0, 0.12, 0.16, 0.1),
  ],
  coins: [
    tone("triangle", 1568, 2093, 0.08, 0.14),
    tone("triangle", 1760, 2349, 0.08, 0.12, 0.07),
    tone("triangle", 2093, 2637, 0.08, 0.12, 0.14),
    tone("triangle", 2349, 3136, 0.1, 0.1, 0.21),
    tone("sine", 3136, 3136, 0.25, 0.08, 0.3),
  ],
  call: [
    tone("sine", 587, 587, 0.22, 0.22),
    tone("sine", 698, 698, 0.22, 0.22, 0.22),
    tone("sine", 880, 880, 0.22, 0.22, 0.44),
    tone("sine", 1175, 1175, 0.4, 0.22, 0.66),
    tone("sawtooth", 300, 900, 0.7, 0.12, 1.1),
    tone("noise", 0, 0, 0.5, 0.18, 1.3),
  ],
  // The dragon's voice: little growling syllables, three of them so its speech runs up and down; and the same frightened, higher and
  // harder. A warning opens with a roar.
  voiceA: [
    tone("sawtooth", 196, 247, 0.07, 0.075),
    tone("triangle", 392, 494, 0.07, 0.09),
  ],
  voiceB: [
    tone("sawtooth", 247, 208, 0.065, 0.075),
    tone("triangle", 494, 415, 0.065, 0.09),
  ],
  voiceC: [
    tone("sawtooth", 220, 294, 0.08, 0.075),
    tone("triangle", 440, 587, 0.08, 0.09),
  ],
  cryA: [
    tone("sawtooth", 330, 440, 0.06, 0.1),
    tone("triangle", 660, 880, 0.06, 0.1),
  ],
  cryB: [
    tone("sawtooth", 440, 349, 0.06, 0.1),
    tone("triangle", 880, 698, 0.06, 0.1),
  ],
  cryC: [
    tone("sawtooth", 392, 523, 0.07, 0.1),
    tone("triangle", 784, 1046, 0.07, 0.1),
  ],
  roar: [
    tone("sawtooth", 150, 420, 0.22, 0.2),
    tone("sawtooth", 420, 170, 0.5, 0.2, 0.2),
    tone("noise", 0, 0, 0.6, 0.18, 0.08),
  ],
  // The Depths shaking: a groan of stone under a long rumble, cracks running through it.
  quake: [
    tone("noise", 0, 0, 2.6, 0.42),
    tone("sine", 48, 30, 2.6, 0.5),
    tone("square", 90, 40, 0.12, 0.2, 0.35),
    tone("noise", 0, 0, 0.08, 0.4, 0.35),
    tone("noise", 0, 0, 0.08, 0.36, 1.05),
    tone("square", 110, 45, 0.12, 0.18, 1.05),
    tone("noise", 0, 0, 0.5, 0.34, 1.7),
  ],
  aftershock: [
    tone("noise", 0, 0, 1.1, 0.26),
    tone("sine", 50, 34, 1.1, 0.34),
    tone("noise", 0, 0, 0.07, 0.24, 0.4),
  ],
  start: commonEffects.start,
} as const satisfies Record<string, Effect>;

export type EffectName = keyof typeof effects;
