import { tone, type Effect } from "@frostbite/game-sdk/audio/effects";

// The tune the dragon plays on the flute for the way up to the sky garden: the breath before it, and then eleven notes, each with a little
// air in it and the stone of the Depths giving it back a moment later.
const tune = [
  [587, 0, 0.5],
  [698, 0.5, 0.27],
  [784, 0.76, 0.27],
  [880, 1.02, 0.7],
  [1047, 1.7, 0.32],
  [880, 2, 0.42],
  [784, 2.4, 0.32],
  [698, 2.7, 0.32],
  [784, 3, 0.32],
  [880, 3.3, 0.38],
  [1175, 3.66, 1],
] as const;

export const songs = {
  breathIn: [
    tone("noise", 0, 0, 0.42, 0.07),
    tone("sine", 240, 420, 0.4, 0.03),
  ],
  fluteSong: tune.flatMap(([note, at, long]) => [
    tone("sine", note, note * 1.004, long, 0.2, at),
    tone("triangle", note * 2, note * 2, long * 0.8, 0.035, at),
    tone("noise", 0, 0, 0.07, 0.03, at),
    tone("sine", note, note, long * 0.9, 0.055, at + 0.26),
  ]),
} as const satisfies Record<string, Effect>;
