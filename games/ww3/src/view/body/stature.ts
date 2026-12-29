import type { Look, Species } from "../../roster/looks.ts";

// How tall a wrestler stands and how big their head is, by what they are and how heavy: critters and little ones start near three feet
// with big heads, the heavyweights stand six feet with heads that look small on them, and everyone else falls between, a little
// different each, so the roster runs evenly from three-foot starters to six-foot giants.

// The skeleton is written for someone 1.75 m tall.
const restMetres = 1.75;
const feet = 0.3048;

// Shortest and tallest (feet) for each kind, light to heavy; and how big the head is on them.
const kinds: Readonly<Record<Species, readonly [number, number, number]>> = {
  alien: [3, 5.2, 1.22],
  ape: [4.4, 6.3, 0.92],
  bird: [3, 4.8, 1.15],
  blob: [3, 5, 1.1],
  block: [4, 6.2, 0.95],
  cat: [3, 4.4, 1.25],
  dog: [3, 5.2, 1.15],
  dragon: [4.4, 6.3, 0.95],
  fox: [3, 5, 1.18],
  frog: [3, 4.4, 1.28],
  hippo: [4.2, 6.3, 0.95],
  human: [3.8, 6.3, 1],
  kraken: [4.2, 6.3, 0.95],
  penguin: [3, 4.2, 1.22],
  pixel: [3.2, 5.8, 1.12],
  robot: [3.8, 6.3, 0.94],
  squirrel: [3, 4, 1.3],
  whale: [4.8, 6.3, 0.9],
};

export interface Stature {
  // Feet tall, the whole body's scale and the head's.
  readonly feet: number;
  readonly scale: number;
  readonly head: number;
}

export function statureOf(look: Look, weight: number, index: number): Stature {
  const [low, high, head] = kinds[look.species];
  const jitter = (((index * 37) % 11) - 5) * 0.05;
  const tall = Math.max(
    3,
    Math.min(6.3, low + ((high - low) * weight) / 3 + jitter),
  );
  const headJitter = (((index * 53) % 9) - 4) * 0.025;
  // The smaller they are, the bigger the head looks on them.
  const chibi = Math.max(0, (5 - tall) * 0.06);
  return {
    feet: Math.round(tall * 10) / 10,
    head: Math.max(0.82, Math.min(1.45, head + headJitter + chibi)),
    scale: (tall * feet) / restMetres,
  };
}

// The height as it is printed: 5'11".
export function heightWords(tall: number): string {
  const inches = Math.round(tall * 12);
  return `${String(Math.floor(inches / 12))}'${String(inches % 12)}"`;
}
