// The opening's clock. Everything in it (`plan.ts`, `hazards.ts`) is told in story time; what is seen runs on the picture's time, which is
// the same but for a few moments when it slows: as the tree comes down on the sleepers, as a boulder skims over a dragon, and as the last
// boulder is blown apart in their faces; and for the great one at the portal's mouth.
export const shotStarts = [0, 3.1, 6.1, 9.2] as const;
export const lastShotEnds = 12.05;
// When the title comes in, and how long Blinky plays with it and with whoever is watching after that.
export const titleStory = 12.4;
export const finaleSeconds = 8.6;

// Each slowing: the story time at its middle, how long it lasts on the picture's clock, and how slow it gets at its slowest.
const slows = [
  { by: 0.12, length: 0.8, middle: 2.06 },
  { by: 0.2, length: 0.6, middle: 5.38 },
  { by: 0.1, length: 1, middle: 8.62 },
  { by: 0.14, length: 2, middle: 10.86 },
] as const;

// How much of the picture's time a slowing has eaten by `u` (0 to 1) of the way through it.
const eaten = (length: number, by: number, u: number): number =>
  length * (1 - by) * (u / 2 - Math.sin(2 * Math.PI * u) / (4 * Math.PI));

// Each slowing, with the picture time it begins at.
const windows = slows.reduce<{ at: number; by: number; length: number }[]>(
  (made, slow) => {
    const before = made.reduce((sum, w) => sum + eaten(w.length, w.by, 1), 0);
    const half = (slow.length * (1 + slow.by)) / 4;
    made.push({
      at: slow.middle - half + before,
      by: slow.by,
      length: slow.length,
    });
    return made;
  },
  [],
);

export function storyAt(t: number): number {
  let story = t;
  for (const w of windows)
    story -= eaten(
      w.length,
      w.by,
      Math.max(0, Math.min(1, (t - w.at) / w.length)),
    );
  return story;
}

// The picture time at which the story reaches `story`.
export function pictureAt(story: number): number {
  let low = story;
  let high = story + 3;
  for (let k = 0; k < 40; k += 1) {
    const middle = (low + high) / 2;
    if (storyAt(middle) < story) low = middle;
    else high = middle;
  }
  return high;
}

// Which shot is playing at `story` (1 to 5).
export type Shot = 1 | 2 | 3 | 4 | 5;
export const shotAt = (story: number): Shot =>
  story < shotStarts[1]
    ? 1
    : story < shotStarts[2]
      ? 2
      : story < shotStarts[3]
        ? 3
        : story < lastShotEnds
          ? 4
          : 5;
