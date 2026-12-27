import type { EffectName } from "../../audio.ts";
import type { News, PlayState } from "../../rules/types.ts";
import { promptCards } from "../../script/deck.ts";
import { type Find, isRelic } from "../../script/finds.ts";
import type { Apart } from "../../view/apart.ts";
import type { FilmId } from "../../view/films/films.ts";
import type { CardPanel } from "../card-panel.ts";
import type { Card } from "../cards.ts";
import { bestAt, type Cue, cuesOf } from "./cues.ts";
import { createExaminer } from "./examine.ts";
import { createPack, type Pack } from "./pack.ts";
import { createScreening, type Showing } from "./screening.ts";

// Everything that is looked at while the run stands still: the films at the story's turning points, things held up close, and the
// backpack. They come one at a time, in the order the news of the run brought them, and the run goes on from exactly where it stood. None
// of it is there on a device that draws the flat map.
export interface Aside {
  // Settles once everything waiting has been shown.
  settled(): Promise<void>;
  clear(): void;
  frame(frame: {
    readonly cards: readonly Card[];
    readonly picture: (find: Find) => HTMLCanvasElement | null;
    // Whether a run is on, and nothing (a pause, the cards) is over it.
    readonly free: boolean;
    readonly running: boolean;
    readonly state: PlayState;
    readonly time: number;
  }): Apart | null;
  // Hears the news of a run. Answers null where it brings nothing to look at, or how long from now the best picture for a card will be
  // on the screen, in milliseconds (0 for this very moment).
  hear(news: News, state: PlayState): number | null;
  readonly pack: Pick<Pack, "bump" | "toggle">;
  // Whether the run stands still for it.
  readonly still: () => boolean;
}

export interface AsideParts {
  // Where a card is turned over, saved and shared: it lies over the backpack, which is there again after it.
  readonly cardPanel: Pick<CardPanel, "isOpen" | "open">;
  // Whether there is a picture to show any of it in.
  readonly deep: () => boolean;
  readonly sfx: (effect: EffectName) => void;
}

// The films at the end of which there is something new in the backpack.
const gives: ReadonlySet<FilmId> = new Set(["hologram", "jackets", "kept"]);

export function createAside(parts: AsideParts): Aside {
  let queue: Cue[] = [];
  let threads = 0;
  let dealt: readonly Card[] = [];
  // Whether nobody of the family has been found yet.
  let alone = true;
  // Whether what is held up was taken out of the backpack.
  let fromPack = false;
  let now = 0;
  let waiting: (() => void)[] = [];
  const screening = createScreening(parts.sfx);
  const run = (showing: Showing, after: () => void = () => undefined): void => {
    screening.start(showing, now, after);
  };
  const pack = createPack({
    card: (index) => {
      parts.cardPanel.open(dealt, index);
    },
    covered: parts.cardPanel.isOpen,
    look(find, shelf) {
      pack.close();
      fromPack = true;
      examiner.open(find, shelf, false, now);
    },
  });
  const examiner = createExaminer({
    away(find, fresh) {
      if (!fresh) {
        // Taken out of the backpack, it goes back, and the backpack is still open.
        if (fromPack) pack.open();
        return;
      }
      const kept = (): void => {
        pack.bump();
      };
      // A relic just found shows what it did, once, on its way into the backpack.
      const cue = queue.find(({ kind }) => kind === "film");
      if (isRelic(find) && cue === undefined)
        run({ kind: "play", relic: find }, kept);
      else kept();
    },
    sfx: parts.sfx,
    together(prompt) {
      run({
        film: {
          alone,
          id: "together",
          suit: promptCards[prompt]?.suit ?? "light",
        },
        kind: "film",
      });
    },
    watch(relic) {
      run({ kind: "play", relic }, () => {
        examiner.open(relic, [relic], false, now);
      });
    },
  });
  const busy = (): boolean => screening.on() || examiner.opened();
  return {
    clear() {
      queue = [];
      threads = 0;
    },
    frame({ cards, free, picture, running, state, time }) {
      now = time;
      alone = state.party.length === 0;
      dealt = cards;
      pack.show(state, cards, running && parts.deep(), picture, time);
      const next =
        !busy() && free && !pack.opened() ? queue.shift() : undefined;
      if (next?.kind === "film")
        run(next, () => {
          if (gives.has(next.film.id)) pack.bump();
        });
      else if (next !== undefined) {
        fromPack = false;
        examiner.open(next.find, [next.find], next.fresh, time);
      }
      const seen = screening.frame(time);
      if (seen !== null) return seen;
      const close = examiner.frame(time);
      if (close !== null) return { close, kind: "close" };
      if (!busy() && queue.length === 0) {
        for (const done of waiting) done();
        waiting = [];
      }
      return null;
    },
    hear(news, state) {
      if (!parts.deep()) return null;
      const cues = cuesOf(news, state, threads === 0);
      if (news.kind === "thread") threads += 1;
      queue.push(...cues);
      const [first] = cues;
      if (first === undefined) return null;
      return first.kind === "film" ? (bestAt[first.film.id] ?? 0) : 0;
    },
    pack,
    settled: () =>
      new Promise((settle) => {
        waiting.push(settle);
      }),
    still: () => busy() || pack.opened() || queue.length > 0,
  };
}
