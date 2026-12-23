import { type Effect, tone } from "@frostbite/game-sdk/audio/effects";

import type { Speaker } from "../script/speech.ts";

// How each of them sounds as their words come out: three small syllables apiece, a voice's hum with a little breath over it, at the pitch and
// the pace that is theirs. Daddy's is low and slow, Mama's warm, Kai's dry, Zora's quick and high, and Sparky's is mostly bell.
export const syllables = ["A", "B", "C"] as const;
export type Syllable = `${Speaker}${(typeof syllables)[number]}`;

const spoken = (
  wave: "sine" | "triangle",
  pitch: number,
  bend: number,
  long: number,
  gain: number,
): Effect => [
  tone(wave, pitch, pitch * bend, long, gain, 0),
  tone("sine", pitch * 2.02, pitch * 2 * bend, long * 0.7, gain * 0.35, 0),
];

export const speaking: Readonly<Record<Syllable, Effect>> = {
  aliA: spoken("triangle", 118, 0.94, 0.09, 0.13),
  aliB: spoken("triangle", 132, 0.92, 0.08, 0.13),
  aliC: spoken("triangle", 109, 1.05, 0.1, 0.13),
  heerahA: spoken("triangle", 208, 0.95, 0.09, 0.1),
  heerahB: spoken("triangle", 233, 0.93, 0.08, 0.1),
  heerahC: spoken("triangle", 196, 1.06, 0.1, 0.1),
  kaiA: spoken("triangle", 247, 0.92, 0.06, 0.09),
  kaiB: spoken("triangle", 262, 0.96, 0.06, 0.09),
  kaiC: spoken("triangle", 233, 0.9, 0.07, 0.09),
  sparkyA: spoken("sine", 784, 1.12, 0.07, 0.08),
  sparkyB: spoken("sine", 880, 1.06, 0.06, 0.08),
  sparkyC: spoken("sine", 698, 1.2, 0.07, 0.08),
  zoraA: spoken("triangle", 330, 1.1, 0.06, 0.08),
  zoraB: spoken("triangle", 370, 0.95, 0.05, 0.08),
  zoraC: spoken("triangle", 311, 1.16, 0.06, 0.08),
};
