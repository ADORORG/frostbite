import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

// A string of the harp, plucked: the touch of a finger, the note and what rings above it, each dying sooner than the one below.
const plucked = (note: number): Effect => [
  tone("noise", 0, 0, 0.006, 0.03),
  tone("triangle", note, note * 0.999, 1.1, 0.09),
  tone("sine", note * 2, note * 2, 0.6, 0.045, 0.004),
  tone("sine", note * 3.01, note * 3, 0.22, 0.022, 0.006),
];

// One for each thread, from the longest string to the shortest, in the key the weaving is played in.
export const harpNotes = [
  "harp0",
  "harp1",
  "harp2",
  "harp3",
  "harp4",
  "harp5",
] as const;

export const harp = {
  harp0: plucked(196),
  harp1: plucked(262),
  harp2: plucked(330),
  harp3: plucked(392),
  harp4: plucked(494),
  harp5: plucked(587),
} as const satisfies Record<(typeof harpNotes)[number], Effect>;
