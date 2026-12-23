import { tone, type Effect } from "@frostbite/game-sdk/audio/effects";

// Defu's mantra as it comes out of the loudspeakers on the lower floors: no words, but her voice, deep and a little torn by the horns, a
// syllable at a time (how high, when, how long), and all of it once more off the far wall.
const spoken = (
  syllables: readonly (readonly [number, number, number])[],
): Effect =>
  syllables.flatMap(([high, at, long]) => [
    tone("sawtooth", high, high * 0.93, long, 0.045, at),
    tone("triangle", high * 3.1, high * 2.8, long * 0.8, 0.05, at),
    tone("noise", 0, 0, 0.03, 0.02, at),
    tone("triangle", high * 1.5, high * 1.4, long, 0.022, at + 0.27),
  ]);

export const mantras = {
  mantraA: spoken([
    [165, 0, 0.2],
    [178, 0.33, 0.12],
    [158, 0.47, 0.3],
    [136, 0.95, 0.2],
    [112, 1.17, 0.42],
  ]),
  mantraB: spoken([
    [150, 0, 0.16],
    [186, 0.33, 0.24],
    [168, 0.66, 0.24],
    [122, 1, 0.42],
  ]),
  mantraC: spoken([
    [172, 0, 0.22],
    [138, 0.33, 0.6],
  ]),
  mantraD: spoken([
    [172, 0, 0.24],
    [180, 0.33, 0.16],
    [222, 0.62, 0.6],
  ]),
  mantraE: spoken([
    [196, 0, 0.24],
    [184, 0.33, 0.16],
    [205, 0.6, 0.26],
    [248, 0.95, 0.6],
  ]),
} as const satisfies Record<string, Effect>;
