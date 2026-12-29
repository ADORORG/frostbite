import { tone, type Effect } from "@frostbite/game-sdk/audio/effects";

// A potion drunk: the flask lifted, its chain ringing on the glass; the cork; each gulp, a little higher as it empties; the warmth of it going
// out through the dragon, up and up; and a very small burp, and what it says after it.
const glug = (from: number): Effect => [
  tone("sine", from, from * 2.1, 0.1, 0.32),
  tone("sine", from * 1.5, from * 0.8, 0.12, 0.22, 0.1),
  tone("triangle", 92, 58, 0.14, 0.2, 0.16),
  tone("noise", 0, 0, 0.05, 0.05, 0.02),
];

export const drinks = {
  burp: [
    tone("sawtooth", 128, 74, 0.2, 0.13),
    tone("square", 96, 61, 0.22, 0.09, 0.02),
    tone("noise", 0, 0, 0.12, 0.08, 0.06),
    tone("sine", 520, 780, 0.09, 0.1, 0.36),
    tone("sine", 660, 990, 0.12, 0.1, 0.47),
  ],
  clink: [
    tone("sine", 2_340, 2_320, 0.4, 0.07),
    tone("sine", 3_510, 3_480, 0.3, 0.045, 0.03),
    tone("triangle", 4_700, 4_650, 0.12, 0.035, 0.12),
    tone("sine", 2_640, 2_610, 0.3, 0.04, 0.2),
  ],
  glugA: glug(196),
  glugB: glug(233),
  glugC: glug(277),
  glugD: glug(330),
  pop: [
    tone("sine", 210, 940, 0.05, 0.5),
    tone("noise", 0, 0, 0.035, 0.32),
    tone("sine", 1_400, 700, 0.06, 0.16, 0.03),
    tone("noise", 0, 0, 0.3, 0.04, 0.05),
  ],
  warmth: [
    ...[262, 330, 392, 523, 659, 784, 1_047].flatMap((note, k) => [
      tone("sine", note, note * 1.002, 0.9, 0.12, k * 0.07),
      tone("triangle", note * 2, note * 2, 0.5, 0.03, k * 0.07 + 0.02),
    ]),
    tone("sine", 62, 124, 0.7, 0.34),
    tone("noise", 0, 0, 0.9, 0.05, 0.04),
  ],
} as const satisfies Record<string, Effect>;
