import {
  inscriptionMoment,
  momentTicks,
  readLead,
  readMoment,
  readPace,
  riddleMoment,
  scrollMoment,
} from "../rules/moments.ts";
import { ticksPerSecond } from "../rules/constants.ts";
import type { PlayState } from "../rules/types.ts";
import { clues, inscription, scrollClues } from "../script/lines.ts";
import { riddleWords } from "../script/riddles.ts";

// How the dragon reads: the words of a rune stone or a scroll laid out in lines, and when each is reached, so the page of light they burn
// on (`fx/page.ts`), the camera behind the dragon's eyes (`moments.ts`) and its murmuring voice (the page's speech) all keep to one pace.
export interface Reading {
  readonly text: string;
  readonly words: readonly string[];
  // What it is written on: a stone before it, a scroll in its paws, or the Dragon Flute.
  readonly on: "stone" | "scroll" | "flute";
  // Seconds before the first word, and between one word and the next: a nine-year-old's pace. After the last, the whole of it waits,
  // bright, until the player lets it go.
  readonly lead: number;
  readonly pace: number;
  readonly seconds: number;
}

const lead = readLead / ticksPerSecond;
const pace = readPace / ticksPerSecond;

// What is being read in `moment`, or null.
export function readingOf(moment: number): Reading | null {
  const ticks = momentTicks[moment];
  const text =
    moment >= riddleMoment
      ? riddleWords[moment - riddleMoment]
      : moment === inscriptionMoment
        ? inscription
        : moment >= scrollMoment
          ? scrollClues[moment - scrollMoment]
          : clues[moment - readMoment];
  if (moment < readMoment || text === undefined || ticks === undefined)
    return null;
  return {
    lead,
    on:
      moment >= riddleMoment
        ? "stone"
        : moment === inscriptionMoment
          ? "flute"
          : moment >= scrollMoment
            ? "scroll"
            : "stone",
    pace,
    seconds: ticks / ticksPerSecond,
    text,
    words: text.split(" "),
  };
}

// The reading going on now and seconds into it, or null.
export function readingNow(
  state: PlayState,
  alpha = 0,
): { readonly reading: Reading; readonly s: number } | null {
  if (state.moment < readMoment) return null;
  const reading = readingOf(state.moment);
  const s = (state.tick - state.momentAt + alpha) / ticksPerSecond;
  return reading === null || s < 0 || s >= reading.seconds
    ? null
    : { reading, s };
}

// How many words have been read `s` seconds in (whole words, and how far into the next).
export const wordsRead = (reading: Reading, s: number): number =>
  Math.max(
    0,
    Math.min(reading.words.length, (s - reading.lead) / reading.pace),
  );

// A word where it lies on the page: its line, and its middle and width across, all in the page's own measure (the page is 1 wide, its
// middle at 0, 0, and y goes up).
export interface Placed {
  readonly word: string;
  readonly x: number;
  readonly y: number;
  readonly wide: number;
}
export interface Layout {
  readonly placed: readonly Placed[];
  // The page's height against its width, and the size of a letter against its width.
  readonly tall: number;
  readonly size: number;
}

// How wide a word is against its letters' size, near enough, where there is no pen to measure with.
const guess = (text: string): number => text.length * 0.47;
const lineHeight = 1.42;
const margin = 0.06;

export function layOut(
  words: readonly string[],
  perLine: number,
  measure: (text: string) => number = guess,
): Layout {
  const lines: string[][] = [[]];
  let length = 0;
  for (const word of words) {
    if (length > 0 && length + 1 + word.length > perLine) {
      lines.push([]);
      length = 0;
    }
    lines[lines.length - 1]?.push(word);
    length += word.length + 1;
  }
  const widths = lines.map((line) => measure(line.join(" ")));
  const size = Math.min(
    0.12,
    (1 - margin * 2) / Math.max(1, ...widths.map((wide) => wide)),
  );
  const tall = lines.length * size * lineHeight + margin * 2;
  const placed = lines.flatMap((line, row) => {
    const start = -((widths[row] ?? 0) * size) / 2;
    const y = tall / 2 - margin - (row + 0.5) * size * lineHeight;
    return line.map((word, k) => {
      const before = measure([...line.slice(0, k), ""].join(" "));
      const wide = measure(word) * size;
      return { wide, word, x: start + before * size + wide / 2, y };
    });
  });
  return { placed, size, tall };
}

// Where on the page the eye is, `read` words in: gliding from each word to the next.
export function eyeOn(
  layout: Layout,
  read: number,
): { readonly x: number; readonly y: number } {
  const last = layout.placed.length - 1;
  const at = Math.max(0, Math.min(last, read - 0.5));
  const from = layout.placed[Math.floor(at)];
  const to = layout.placed[Math.min(last, Math.floor(at) + 1)];
  if (from === undefined || to === undefined) return { x: 0, y: 0 };
  const t = at - Math.floor(at);
  const eased = t * t * (3 - 2 * t);
  return {
    x: from.x + (to.x - from.x) * eased,
    y: from.y + (to.y - from.y) * eased,
  };
}

// How many letters go on a line: fewer on a phone held upright, so the words stay large.
export const perLineOf = (upright: boolean, flute = false): number =>
  flute ? (upright ? 18 : 30) : upright ? 16 : 24;
