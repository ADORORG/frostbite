import { tone, type Effect } from "@frostbite/game-sdk/audio/effects";

// The last rocket's film: Glitchy's broken chirps, and the crackle it comes and goes in; something very big falling into the sun, the blast
// after it, and the ringing after that; and, in the quiet, two hands: a warm low chord, small soft weights, plates no bigger than a grain of
// rice running into place, and a slow tune.
const scatter = (
  notes: readonly number[],
  from: number,
  apart: number,
  loud: number,
): Effect =>
  notes.map((note, k) =>
    tone("square", note, note * 1.5, 0.035, loud, from + k * apart),
  );

export const losts = {
  glitch: [
    ...scatter([880, 1760, 660, 1320, 990], 0, 0.045, 0.07),
    tone("noise", 0, 0, 0.12, 0.06),
  ],
  glitchA: [
    tone("square", 620, 930, 0.05, 0.07),
    tone("triangle", 930, 760, 0.08, 0.13, 0.05),
  ],
  glitchB: [
    tone("square", 740, 560, 0.05, 0.07),
    tone("triangle", 560, 880, 0.08, 0.13, 0.05),
  ],
  glitchC: [
    tone("square", 990, 990, 0.03, 0.06),
    tone("square", 990, 990, 0.03, 0.06, 0.05),
    tone("triangle", 830, 1040, 0.08, 0.13, 0.09),
  ],
  glitchIn: [
    ...scatter(
      [330, 495, 415, 660, 550, 880, 740, 1175, 990, 1480],
      0,
      0.13,
      0.06,
    ),
    tone("sine", 110, 440, 1.5, 0.16),
    tone("noise", 0, 0, 1.3, 0.05, 0.1),
    tone("triangle", 880, 1320, 0.3, 0.18, 1.45),
  ],
  glitchOut: [
    ...scatter([1480, 990, 1175, 740, 880, 550, 660, 415], 0, 0.045, 0.07),
    tone("sine", 660, 82, 0.5, 0.2),
    tone("noise", 0, 0, 0.35, 0.08, 0.1),
  ],
  sunk: [
    tone("sine", 92, 34, 1.7, 0.4),
    tone("noise", 0, 0, 1.5, 0.16, 0.1),
    tone("sawtooth", 46, 58, 1.9, 0.12, 0.2),
  ],
  blastWave: [
    tone("noise", 0, 0, 1.6, 0.42, 0.12),
    tone("sine", 132, 26, 1.8, 0.5, 0.12),
    tone("sawtooth", 70, 30, 1.3, 0.2, 0.12),
    tone("noise", 0, 0, 0.7, 0.14, 1.5),
  ],
  ringing: [
    tone("sine", 2960, 2930, 2.4, 0.035),
    tone("sine", 1480, 1470, 2, 0.03, 0.1),
    tone("sine", 55, 49, 2.6, 0.18, 0.2),
  ],
  palms: [
    tone("sine", 98, 98, 3, 0.22),
    tone("sine", 147, 147, 2.8, 0.15, 0.25),
    tone("triangle", 196, 196, 2.6, 0.08, 0.5),
    tone("sine", 247, 247, 2.4, 0.08, 0.8),
    tone("sine", 294, 294, 2.2, 0.06, 1.1),
  ],
  nestled: [
    tone("sine", 130, 70, 0.22, 0.3),
    tone("noise", 0, 0, 0.12, 0.08),
    tone("sine", 170, 96, 0.14, 0.18, 0.28),
    tone("sine", 180, 104, 0.14, 0.16, 0.55),
  ],
  platesA: scatter(
    [1760, 2093, 1976, 2349, 2093, 2637, 2349, 2794],
    0,
    0.07,
    0.022,
  ),
  platesB: scatter(
    [2093, 2637, 2349, 3136, 2794, 3520, 3136, 2637],
    0,
    0.09,
    0.02,
  ),
  lullaby: [392, 494, 587, 494, 440, 392].map((note, k) =>
    tone("triangle", note, note, 0.85, 0.11, k * 0.6),
  ),
} as const satisfies Record<string, Effect>;
