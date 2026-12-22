import { type Tone, tone } from "@frostbite/game-sdk/audio/effects";
import { seeded } from "@frostbite/game-sdk/seeded";

// Natural sounds out of grains. The SDK plays tones that glide and bursts of hiss; a fire, a splash or a footstep on gravel is none of
// those, but it is hundreds of tiny ones: a roar is a crowd of short low notes, no two alike; a crackle, specks of hiss a few thousandths
// of a second long; water, little bubbles whose notes run up as they close. Everything here is worked out from a seed, so each sound is
// data like any other.
export type Dice = () => number;
export const dice = (seed: number): Dice => seeded(seed * 7_919 + 13);

export const between = (roll: Dice, from: number, to: number): number =>
  from + (to - from) * roll();
// Between two pitches the way the ear hears them: as much room in each octave.
export const pitch = (roll: Dice, low: number, high: number): number =>
  low * Math.pow(high / low, roll());

export interface Swell {
  // Seconds in, how long, and how loud at its height.
  readonly at: number;
  readonly long: number;
  readonly gain: number;
  // The share of it spent rising and falling away.
  readonly rise?: number;
  readonly fall?: number;
}
const level = ({ fall = 0.5, rise = 0.12 }: Swell, u: number): number =>
  Math.min(1, u / Math.max(1e-3, rise)) *
  Math.pow(Math.min(1, (1 - u) / Math.max(1e-3, fall)), 1.4);

// The body of a fire: short low notes tumbling over one another, thickest at the bottom.
export function roar(
  roll: Dice,
  swell: Swell,
  low: number,
  high: number,
  many: number,
): Tone[] {
  return Array.from({ length: many }, (_, k) => {
    const u = (k + roll()) / many;
    const from = pitch(roll, low, high);
    const wave =
      roll() < 0.45 ? "sawtooth" : roll() < 0.6 ? "triangle" : "sine";
    const loud =
      swell.gain *
      level(swell, u) *
      Math.pow(low / from, 0.45) *
      between(roll, 0.45, 1) *
      (wave === "sawtooth" ? 0.55 : 1);
    return tone(
      wave,
      from * between(roll, 0.85, 1.35),
      from * between(roll, 0.55, 1.05),
      between(roll, 0.07, 0.2),
      Math.max(0.002, loud),
      swell.at + u * swell.long,
    );
  });
}

// Its breath: hiss that gutters, louder and softer from one moment to the next.
export function hiss(roll: Dice, swell: Swell, many: number): Tone[] {
  return Array.from({ length: many }, (_, k) => {
    const u = (k + 0.6 * roll()) / many;
    return tone(
      "noise",
      0,
      0,
      (swell.long / many) * between(roll, 1.6, 3.4),
      Math.max(0.001, swell.gain * level(swell, u) * between(roll, 0.35, 1)),
      swell.at + u * swell.long,
    );
  });
}

// Wood and sparks going off in it: specks of hiss, and here and there a pop with some body to it.
export function crackle(roll: Dice, swell: Swell, many: number): Tone[] {
  return Array.from({ length: many }, () => {
    const u = roll();
    const at = swell.at + u * swell.long;
    const loud = swell.gain * (0.25 + 0.75 * roll() ** 2) * (1 - 0.6 * u);
    if (roll() < 0.3)
      return tone(
        "triangle",
        pitch(roll, 700, 2_400),
        pitch(roll, 160, 420),
        between(roll, 0.008, 0.022),
        loud * 1.2,
        at,
      );
    return tone("noise", 0, 0, between(roll, 0.003, 0.014), loud, at);
  });
}

// Bubbles closing under water: each a clear note that runs up as it shrinks.
export function bubbles(
  roll: Dice,
  swell: Swell,
  low: number,
  high: number,
  many: number,
): Tone[] {
  return Array.from({ length: many }, () => {
    const u = roll() ** 1.4;
    const from = pitch(roll, low, high);
    return tone(
      "sine",
      from,
      from * between(roll, 1.35, 2.5),
      between(roll, 0.028, 0.085) * Math.pow(700 / from, 0.25),
      Math.max(
        0.004,
        swell.gain * between(roll, 0.3, 1) * Math.pow(low / from, 0.3),
      ),
      swell.at + u * swell.long,
    );
  });
}

// Stones knocking and turning over: hard little clicks close together.
export function rattle(
  roll: Dice,
  swell: Swell,
  low: number,
  high: number,
  many: number,
): Tone[] {
  return Array.from({ length: many }, () => {
    const u = roll();
    const at = swell.at + u * swell.long;
    const loud = swell.gain * between(roll, 0.25, 1) * (1 - 0.55 * u);
    const from = pitch(roll, low, high);
    return roll() < 0.6
      ? tone("noise", 0, 0, between(roll, 0.004, 0.018), loud, at)
      : tone(
          "triangle",
          from,
          from * between(roll, 0.4, 0.7),
          between(roll, 0.006, 0.02),
          loud * 1.1,
          at,
        );
  });
}
