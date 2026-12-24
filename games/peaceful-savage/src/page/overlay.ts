import { aimOf } from "../rules/act.ts";
import { things } from "../rules/things.ts";
import type { News, PlayState } from "../rules/types.ts";
import { toastOf } from "../script/news.ts";
import { library } from "../script/books.ts";
import {
  hillHint,
  promptFor,
  readingWords,
  seatedWords,
} from "../script/prompts.ts";
import type { Look } from "../view/reading.ts";
import { createSeating } from "../view/seats.ts";
import { element } from "./elements.ts";
import { writeWithCaps } from "./keycaps.ts";

// The two lines over the screen: the prompt, which hangs over the thing itself, its key as a gold button and what it would do ("E Open the
// fridge"; sat down, "E Stand up"), or, by the giant snake asleep on the hill, what it waits for; and a toast when something happens
// (Sparky found, a skill mastered), which stays a few seconds and goes. With a book open, the first says what turns its page.
export interface Spot {
  // Across and down the screen, in shares of it.
  readonly x: number;
  readonly y: number;
}

export interface Overlay {
  // `look` is what the lead holds up to look at, if anything (see reading.ts), and `spot` where the thing in reach is seen on the screen
  // (null for the prompt's own place at the foot). While somebody is `talking`, or a challenge is under way, theirs are the only words: the
  // prompt is only its key, and nothing else is written.
  readonly show: (
    state: PlayState,
    now: number,
    look?: Look | null,
    spot?: Spot | null,
    talking?: boolean,
  ) => void;
  readonly hear: (news: News, now: number) => void;
}

// How high and how low the prompt may hang, in shares of the picture: under the readouts, and clear of the box the family talks in, wherever
// that is just now (at the foot, or on a phone held upright at the top).
export function roomFor(
  box: { readonly high: number; readonly top: number } | null,
  own: number,
  picture: number,
): readonly [number, number] {
  const [least, most] = [0.24, 0.6];
  if (box === null || box.high === 0 || picture === 0) return [least, most];
  const gap = 8;
  if (box.top + box.high / 2 < picture / 2)
    return [
      Math.max(
        least,
        Math.min(0.75, (box.top + box.high + own + gap) / picture),
      ),
      0.75,
    ];
  return [least, Math.max(least, Math.min(most, (box.top - gap) / picture))];
}

const within = (value: number, least: number, most: number): string =>
  `${String(Math.round(Math.max(least, Math.min(most, value)) * 1_000) / 10)}%`;

const thingIds = things.map((thing) => thing.id);
export const toastMs = 3_500;

export function createOverlay(actWord: () => string): Overlay {
  const prompt = element("prompt", "p");
  const picture = element("stage", "div");
  const speech = element("speech", "div");
  const toast = element("toast", "p");
  let until = 0;
  let written = "";
  // Whether the lead sits, worked out as the view works it out (see seats.ts).
  const seating = createSeating();
  const page = element("reading", "p");
  return {
    hear(news, now) {
      const line = toastOf(news);
      if (line === null) return;
      toast.textContent = line;
      until = now + toastMs;
    },
    show(state, now, look = null, spot = null, talking = false) {
      const aim = aimOf(state);
      const sat = seating.update(state, 0);
      const open = look?.at.kind === "book" ? look.at : null;
      const leaves = open === null ? [] : (library[open.book]?.pages ?? []);
      const does =
        open !== null
          ? open.opening >= leaves.length - 1
            ? readingWords.last
            : readingWords.more
          : aim === null
            ? null
            : sat === null
              ? promptFor(aim.target, state, thingIds)
              : seatedWords[sat.seat.kind];
      const line =
        does === null
          ? talking
            ? ""
            : (hillHint(state) ?? "")
          : `[${actWord()}] ${does}`;
      if (line !== written) {
        written = line;
        writeWithCaps(prompt, line);
      }
      // Over the thing itself, unless a book is open, the lead is sat down, or the thing is out of the picture.
      const over = does !== null && open === null && sat === null ? spot : null;
      prompt.dataset.over = String(over !== null);
      prompt.dataset.brief = String(talking && does !== null);
      // As much of it as there is either side of the thing must be in the picture.
      const half = prompt.offsetWidth / Math.max(1, picture.offsetWidth) / 2;
      const side = Math.max(0.16, half + 0.02);
      prompt.style.left = over === null ? "" : within(over.x, side, 1 - side);
      const [least, most] = roomFor(
        speech.hidden
          ? null
          : { high: speech.offsetHeight, top: speech.offsetTop },
        prompt.offsetHeight,
        picture.offsetHeight,
      );
      prompt.style.top = over === null ? "" : within(over.y, least, most);
      // The words of an open page, for a screen reader.
      const words =
        open === null
          ? ""
          : `${library[open.book]?.title ?? ""}. ${leaves[open.opening]?.words ?? ""}`;
      if (page.textContent !== words) page.textContent = words;
      // A clue is read from its scroll, so its line over the screen is kept for the ear.
      toast.dataset.read = String(look?.at.kind === "clue");
      if (now >= until || talking || state.moment !== null)
        toast.textContent = "";
    },
  };
}
