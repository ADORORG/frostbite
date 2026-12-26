import { tone, type Effect } from "@frostbite/game-sdk/audio/effects";

// The ancient dragon: a hum so low that it is felt before it is heard, a roar that rolls round the hall and comes back, a laugh like rocks
// going down a hill, wings coming in for Defu; and its slow voice, three syllables of it.
export const elders = {
  // Defu's chariot: chain running out over an edge; and the thing itself, timber and gold, taking a weight.
  chains: Array.from({ length: 11 }, (_, k) =>
    tone(
      k % 2 === 0 ? "square" : "triangle",
      1_500 + 340 * (k % 3),
      900,
      0.05,
      0.035,
      k * 0.085 + 0.02 * (k % 3),
    ),
  ),
  chariot: [
    tone("sine", 120, 58, 0.34, 0.26),
    tone("noise", 0, 0, 0.12, 0.09),
    tone("triangle", 620, 590, 0.5, 0.06, 0.03),
    tone("sawtooth", 210, 170, 0.22, 0.03, 0.12),
  ],
  elder: [
    tone("sine", 41, 49, 1.6, 0.34),
    tone("triangle", 82, 98, 1.5, 0.14, 0.05),
    tone("sine", 123, 110, 1.3, 0.07, 0.2),
    tone("noise", 0, 0, 1.2, 0.05, 0.1),
  ],
  elderRoar: [
    tone("sawtooth", 58, 152, 0.7, 0.24),
    tone("sawtooth", 152, 44, 1.9, 0.24, 0.66),
    tone("sine", 74, 190, 0.7, 0.3),
    tone("sine", 190, 36, 2, 0.32, 0.66),
    tone("noise", 0, 0, 2.2, 0.32, 0.3),
    tone("noise", 0, 0, 1.4, 0.12, 2.3),
    tone("sine", 60, 30, 1.6, 0.16, 2.3),
  ],
  elderLaugh: [0, 0.24, 0.46, 0.7, 0.98].flatMap((at, k) => [
    tone("sawtooth", 104 - k * 7, 66 - k * 4, 0.17, 0.16 - k * 0.02, at),
    tone("sine", 90 - k * 6, 52 - k * 3, 0.2, 0.3 - k * 0.03, at),
    tone("noise", 0, 0, 0.09, 0.09, at),
  ]),
  elderA: [
    tone("sawtooth", 65, 73, 0.15, 0.09),
    tone("sine", 98, 110, 0.17, 0.2),
    tone("triangle", 196, 220, 0.13, 0.05),
  ],
  elderB: [
    tone("sawtooth", 73, 61, 0.15, 0.09),
    tone("sine", 110, 92, 0.17, 0.2),
    tone("triangle", 220, 185, 0.13, 0.05),
  ],
  elderC: [
    tone("sawtooth", 69, 82, 0.17, 0.09),
    tone("sine", 104, 123, 0.19, 0.2),
    tone("triangle", 208, 247, 0.14, 0.05),
  ],
  wingbeats: [0, 0.38, 0.76, 1.14, 1.52].flatMap((at, k) => [
    tone("noise", 0, 0, 0.24, 0.14 + (k % 3) * 0.05, at),
    tone("sine", 120, 48, 0.24, 0.2, at),
  ]),
} as const satisfies Record<string, Effect>;
