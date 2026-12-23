import { tone, type Effect } from "@frostbite/game-sdk/audio/effects";

// The last flight: one of the ancient dragon's feet coming down as it is ridden; the wind up there; its fire going over the land, in pieces
// that follow one another; and the tune they go home to, slow and wide, with the flute's own notes at the top of it.
const scorch = (low: number, late: number): Effect => [
  tone("noise", 0, 0, 1.25, 0.3),
  tone("noise", 0, 0, 0.7, 0.16, late),
  tone("sawtooth", low, low * 0.7, 1.2, 0.13),
  tone("sine", low * 0.8, low * 0.45, 1.25, 0.3, 0.05),
  tone("sine", 128, 34, 0.5, 0.24, late),
];
const home = [
  [294, 0, 1.5],
  [440, 0.75, 0.8],
  [587, 1.5, 1.5],
  [554, 2.6, 0.5],
  [587, 3, 1.6],
  [440, 4.2, 0.8],
  [494, 4.8, 1.2],
  [587, 6, 1.4],
  [740, 7.2, 1],
  [659, 8, 0.8],
  [587, 8.8, 3.2],
] as const;
const under = [
  [73, 0],
  [98, 3],
  [82, 4.8],
  [110, 7.2],
  [73, 8.8],
] as const;

export const flights = {
  elderStep: [
    tone("sine", 74, 31, 0.34, 0.42),
    tone("noise", 0, 0, 0.16, 0.12),
    tone("triangle", 150, 62, 0.12, 0.08, 0.02),
  ],
  homeSong: [
    ...home.flatMap(([note, at, long]) => [
      tone("sine", note, note * 1.003, long, 0.17, at),
      tone("triangle", note, note, long * 0.9, 0.07, at),
      tone("triangle", note * 2, note * 2, long * 0.7, 0.026, at + 0.03),
    ]),
    ...under.flatMap(([note, at]) => [
      tone("sine", note, note, 3, 0.2, at),
      tone("triangle", note * 2, note * 2, 2.8, 0.08, at + 0.05),
      tone("triangle", note * 3, note * 3, 2.6, 0.05, at + 0.1),
    ]),
  ],
  scorchA: scorch(92, 0.5),
  scorchB: scorch(104, 0.32),
  windsong: [
    tone("noise", 0, 0, 2.6, 0.07),
    tone("sine", 310, 420, 1.3, 0.018),
    tone("sine", 420, 290, 1.4, 0.018, 1.2),
  ],
} as const satisfies Record<string, Effect>;
