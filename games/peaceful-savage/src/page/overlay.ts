import { aimOf } from "../rules/act.ts";
import { things } from "../rules/things.ts";
import type { News, PlayState } from "../rules/types.ts";
import { toastOf } from "../script/news.ts";
import { library } from "../script/books.ts";
import {
  arrowWords,
  hillHint,
  promptFor,
  readingWords,
  seatedWords,
  tugWords,
} from "../script/prompts.ts";
import type { Look } from "../view/reading.ts";
import { createSeating } from "../view/seats.ts";
import { element } from "./elements.ts";

// The two lines over the screen: what the act key would do where the lead stands ("E: open the fridge"; sat down, "E: stand up") or, by
// the giant snake asleep on the hill, what it waits for, or, when Sparky tugs, to follow him; and a toast when something happens
// (Sparky found, a skill mastered), which stays a few seconds and goes. With a book open, the first says what turns its page.
export interface Overlay {
  // `look` is what the lead holds up to look at, if anything (see reading.ts).
  readonly show: (
    state: PlayState,
    now: number,
    tugging?: boolean,
    look?: Look | null,
  ) => void;
  readonly hear: (news: News, now: number) => void;
}

const thingIds = things.map((thing) => thing.id);
export const toastMs = 3_500;

export function createOverlay(actWord: () => string): Overlay {
  const prompt = element("prompt", "p");
  const toast = element("toast", "p");
  let until = 0;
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
    show(state, now, tugging = false, look = null) {
      const aim = aimOf(state);
      const sat = seating.update(state, 0);
      const open = look?.at.kind === "book" ? look.at : null;
      const leaves = open === null ? [] : (library[open.book]?.pages ?? []);
      prompt.textContent =
        open !== null
          ? `${actWord()}: ${open.opening >= leaves.length - 1 ? readingWords.last : readingWords.more}`
          : aim === null
            ? (hillHint(state) ??
              (tugging ? (state.sparky ? tugWords : arrowWords) : ""))
            : `${actWord()}: ${sat === null ? promptFor(aim.target, state, thingIds) : seatedWords[sat.seat.kind]}`;
      // The words of an open page, for a screen reader.
      const words =
        open === null
          ? ""
          : `${library[open.book]?.title ?? ""}. ${leaves[open.opening]?.words ?? ""}`;
      if (page.textContent !== words) page.textContent = words;
      // A clue is read from its scroll, so its line over the screen is kept for the ear.
      toast.dataset.read = String(look?.at.kind === "clue");
      if (now >= until) toast.textContent = "";
    },
  };
}
