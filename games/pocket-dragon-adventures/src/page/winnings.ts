import { type Badges, revealMs } from "@frostbite/game-sdk/badges";
import type { Pause } from "@frostbite/game-sdk/pause";

import type { EffectName } from "../audio.ts";

import { type CardFace, idOf } from "../card/faces.ts";
import type { PlayState } from "../rules/types.ts";
import type { Choice } from "../view/hero.ts";
import { holdBadges, type Medals } from "./badges.ts";
import { type Cards, createCards } from "./cards.ts";
import { createExaminer, type Examiner } from "./examine.ts";
import { ticksPerSecond } from "../rules/constants.ts";
import { scoreOf, timeOf } from "../rules/score.ts";
import { isTrophy } from "../script/cards.ts";
import { watchTrophies } from "../card/trophies.ts";
import { createBoards } from "./board.ts";
import { attachCheck } from "./check.ts";
import type { Keeping } from "./keeping.ts";
import { createRegister } from "./register.ts";
import { dayOf, type Run, runOf } from "./runs.ts";
import { createAlbum } from "./share.ts";

// What the player wins: the medal for each milestone, the card struck with it, the view that holds a card (or anything else found) up close,
// and the album the cards are shared from.
export interface Winnings {
  // A run is over: its score and its place on the leaderboard kept, and the great card of the second quest hung in the credits. Whether it is
  // the best yet.
  finished(state: PlayState): boolean;
  readonly cards: Cards;
  readonly examiner: Examiner;
  readonly medals: Medals;
}

const medalUp = (): boolean => document.querySelector(".badge-reveal") !== null;
const atTheEnd = [
  "eggs-saved",
  "beat-defu",
  "ancient-dragon",
  "quest-two",
] as const;
// The great card of the second quest, wherever the page has a place for it: at the foot of the credits, and on the last title.
async function hang(cards: Cards): Promise<void> {
  const card = cards.list().find(({ id }) => id === "quest-two");
  const drawn = card === undefined ? null : await cards.picture(card);
  if (drawn === null) return;
  const source = drawn.toDataURL("image/png");
  for (const place of document.querySelectorAll<HTMLImageElement>(
    "img[data-ultimate]",
  )) {
    place.src = source;
    place.alt = cards.titleOf("quest-two");
    place.hidden = false;
  }
}

export function createWinnings(to: {
  readonly badges: Pick<Badges, "earn">;
  readonly choice: () => Choice;
  readonly figure: (choice: Choice) => Promise<ImageData | null>;
  readonly keeping: Pick<
    Keeping,
    | "cards"
    | "cardsUp"
    | "finish"
    | "ran"
    | "register"
    | "registered"
    | "runs"
    | "showCards"
  >;
  readonly pause: Pick<Pause, "paused" | "set">;
  // Whether a run is on, which stops while the album is open.
  readonly running: () => boolean;
  // The seed of the run that is on.
  readonly seed: () => number;
  readonly sfx: (effect: EffectName) => void;
  readonly state: () => PlayState;
  readonly titles: () => ReadonlyMap<string, string>;
}): Winnings {
  // The run stops while the album is open, and goes on after (unless the player had stopped it already).
  let stopped = false;
  const album = createAlbum(
    () => cards,
    () => {
      stopped = to.running() && !to.pause.paused();
      if (stopped) to.pause.set(true);
    },
    () => {
      if (stopped) to.pause.set(false);
      stopped = false;
    },
  );
  const examiner = createExaminer(to.sfx, {
    auto: () => to.keeping.cardsUp(),
    draw: async (face, fresh) => {
      const id = idOf(face);
      const card =
        (fresh ? cards.latest(id) : undefined) ??
        cards.list().find((one) => one.id === id);
      return card !== undefined && (await cards.picture(card)) !== null;
    },
    faces: () => cards.faces(),
    give: (face, how) => {
      const card = cards.shown(idOf(face));
      if (card !== undefined) album.take(card, how);
    },
    setAuto: (on) => to.keeping.showCards(on),
    title: (face) => cards.titleOf(idOf(face)),
  });
  const cards = createCards({
    ...to,
    keep: (won) => to.keeping.cards(won),
    deal: (face: CardFace, after: number) => examiner.deal(face, after),
    hold: (face: CardFace) => examiner.open(face),
    open: (id) => album.open(id),
    register: createRegister(
      () => to.keeping.registered(),
      (now) => to.keeping.register(now),
      to.seed,
    ),
  });
  attachCheck(cards.titleOf);
  // How the run stood as each was won (it may be a while before there is a quiet moment to give it), and the card's own time.
  const stood = new Map<string, { state: PlayState; seconds?: number }>();
  const held = holdBadges((id) => {
    to.sfx("milestone");
    if (!isTrophy(id)) to.badges.earn(id, cards.titleOf(id));
    const { seconds, state } = stood.get(id) ?? { state: to.state() };
    // (The medal has the picture to itself, and then its card comes.)
    cards.win(id, state, { after: medalUp() ? revealMs : 0, seconds });
  });
  const watch = watchTrophies();
  // The seconds the drive took, the milestones, the tick; and when the dragon came into the Lair (time spent reading left out).
  let [kart, stars, tick] = [0, 0, 0];
  let cameAt = -1;
  let latest: Run | null = null;
  createBoards(
    () => to.keeping.runs(),
    () => latest,
  );
  const medals: Medals = {
    earn(id) {
      stars += 1;
      stood.set(id, { state: to.state() });
      held.earn(id);
    },
    show(state, busy) {
      // Another run: nothing has been won in it yet.
      if (state.tick < tick) [kart, stars, cameAt] = [0, 0, -1];
      ({ tick } = state);
      if (cameAt < 0 && state.phase === "lair") cameAt = timeOf(state);
      for (const { id, seconds } of to.running() ? watch(state) : []) {
        if (seconds !== undefined) kart = seconds;
        stood.set(id, { state, ...(seconds === undefined ? {} : { seconds }) });
        held.earn(id);
      }
      held.show(state, busy);
    },
  };
  return {
    cards,
    examiner,
    finished(state) {
      // What was won in the last moment of it, before anything for the end.
      held.show(state, false);
      latest = runOf(state, to.choice().dragon, {
        day: dayOf(Date.now()),
        kart,
        lair:
          cameAt < 0
            ? 0
            : Math.trunc((timeOf(state) - cameAt) / ticksPerSecond),
        stars,
      });
      to.keeping.ran(latest);
      if (state.lair?.spilled === true) {
        // To hold up while the credits begin, and the great one hangs in them as well.
        for (const id of atTheEnd) cards.win(id, state);
        void hang(cards);
      }
      // The final score's own card, for whoever has won a quest: the last to be held up.
      if (state.bornTick >= 0 || state.lair?.spilled === true)
        cards.win("final-score", state, { parts: latest.parts });
      return to.keeping.finish(scoreOf(state));
    },
    medals,
  };
}
