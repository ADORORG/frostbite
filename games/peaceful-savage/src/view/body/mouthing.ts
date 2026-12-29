// A mouth that is never still: the shapes it makes while its owner talks, and the breath and small moves of a face at rest.
export interface Mouthing {
  readonly ah: number;
  readonly ee: number;
  readonly oo: number;
}

const shut: Mouthing = { ah: 0, ee: 0, oo: 0 };

// The same number from 0 to 1 for the same whole number, scattered.
const scattered = (n: number): number => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

// Speech at a time (seconds): about six syllables a second, each opening on one of three shapes and closing again, some of them hardly
// voiced, with a rest after every few as between words.
export function mouthing(time: number): Mouthing {
  const beat = time * 6.2;
  const syllable = Math.floor(beat);
  const within = beat - syllable;
  const word = Math.floor(syllable / 5);
  if (syllable % 5 >= 3 + Math.round(scattered(word) * 1.4)) return shut;
  const open =
    Math.sin(Math.PI * within) ** 0.8 * (0.45 + 0.55 * scattered(syllable));
  const which = scattered(syllable + 0.5);
  if (which < 0.44) return { ah: open, ee: open * 0.15, oo: 0 };
  if (which < 0.74) return { ah: open * 0.18, ee: open, oo: 0 };
  return { ah: open * 0.12, ee: 0, oo: open };
}

// What a resting face does by itself (each from -1 to 1, slow, never in step): the lips part a little with the breath, a corner of the
// mouth lifts and settles, the brows wander.
export function restless(time: number): {
  readonly breath: number;
  readonly brow: number;
  readonly corner: number;
} {
  return {
    breath: Math.sin(time * 1.35),
    brow: Math.sin(time * 0.47 + 1.3) * Math.sin(time * 0.31),
    corner: Math.sin(time * 0.39 + 0.6) * Math.sin(time * 0.83 + 2),
  };
}

// Where the eyes dart, for no eye rests on one point for long: a new place every second or so, in radians.
export function darting(time: number): { aside: number; down: number } {
  const slot = Math.floor(time * 0.9 + Math.sin(time * 0.4) * 0.35);
  return {
    aside: (scattered(slot + 100) - 0.5) * 0.11,
    down: (scattered(slot + 300) - 0.5) * 0.06,
  };
}
