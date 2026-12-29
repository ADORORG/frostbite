import { setUpSound } from "@frostbite/game-sdk/audio/setup";
import {
  finishRun,
  freshProgress,
  withSound,
  restore,
  type Progress,
} from "@frostbite/game-sdk/best-progress";
import type { GameClient } from "@frostbite/game-sdk/client";
import type { Pause } from "@frostbite/game-sdk/pause";

import { type EffectName, effects, track } from "../audio.ts";
import { type CardFacts, cardsKept } from "../card/facts.ts";
import { element } from "./elements.ts";
import { type Registered, registeredIn, unregistered } from "./register.ts";
import { dayOf, packed, type Run, runsKept, worthKeeping } from "./runs.ts";

// What the platform is asked to remember, and nothing else: the best score, how loud the player likes it, whether they have won the
// first quest (which opens the second), the cards they have won, the runs on the leaderboard, and their place in the cards' register.
export interface Remembered {
  readonly progress: Progress;
  readonly lair: boolean;
  readonly cards: readonly CardFacts[];
  readonly runs: readonly Run[];
  readonly register: Registered;
  // Whether each card is held up as it is won (the player's own choice, on the card).
  readonly cardsUp: boolean;
}
const lairKept = (saved: unknown): boolean =>
  typeof saved === "object" &&
  saved !== null &&
  "lair" in saved &&
  saved.lair === true;
const cardsHidden = (saved: unknown): boolean =>
  typeof saved === "object" &&
  saved !== null &&
  "cardsUp" in saved &&
  saved.cardsUp === false;
// What the platform's saved record holds of it (nothing saved is a fresh start).
export const rememberedIn = (saved: unknown): Remembered => ({
  cards: cardsKept(saved),
  cardsUp: !cardsHidden(saved),
  lair: lairKept(saved),
  progress: restore(saved),
  register: registeredIn(saved),
  runs: runsKept(saved),
});

export interface Keeping {
  best(): number;
  // A run came to this score: whether it is the best yet.
  finish(score: number): boolean;
  // What is remembered of the player the game now has, in place of anything held.
  adopt(remembered: Remembered): void;
  // Whether the platform's badges say this player has won the first quest.
  proven(won: boolean): void;
  // Whether the second quest may be chosen; and the first has just been won, so it may.
  lair(): boolean;
  open(): void;
  // The cards won, kept with the rest; and the runs that have a place on the leaderboard, this one among them if it has.
  cards(cards: readonly CardFacts[]): void;
  ran(run: Run): void;
  runs(): readonly Run[];
  // The player's number on the cards' seals, and how many copies they have saved.
  registered(): Registered;
  register(now: Registered): void;
  cardsUp(): boolean;
  showCards(on: boolean): void;
  readonly sound: ReturnType<typeof setUpSound<EffectName>>;
}

export function createKeeping(
  client: Pick<GameClient, "progress">,
  pause: Pause,
): Keeping {
  let progress: Progress = freshProgress;
  let lair = false;
  let badge = false;
  let cards: readonly CardFacts[] = [];
  let runs: readonly Run[] = [];
  let register = unregistered;
  let cardsUp = true;
  const save = (): void =>
    void client.progress.save({
      best: progress.best,
      cards: cards.map(({ won, ...card }) => ({
        ...card,
        ...(won === undefined ? {} : { won: { ...won } }),
      })),
      cardsUp,
      lair: lair || badge,
      register: { ...register },
      runs: packed(runs),
      sound: progress.sound,
    });
  const sound = setUpSound({
    container: element("sound", "div"),
    effects,
    pause,
    save: (settings) => {
      progress = withSound(progress, settings);
      save();
    },
    track,
  });
  return {
    best: () => progress.best,
    cards(now) {
      cards = now;
      save();
    },
    cardsUp: () => cardsUp,
    showCards(on) {
      cardsUp = on;
      save();
    },
    finish(score) {
      const done = finishRun(progress, score);
      progress = done.progress;
      save();
      return done.newBest;
    },
    ran(run) {
      runs = worthKeeping([...runs, run], dayOf(Date.now()));
      save();
    },
    runs: () => runs,
    registered: () => register,
    register(now) {
      register = now;
      save();
    },
    adopt(remembered) {
      ({ cards, cardsUp, lair, progress, register } = remembered);
      runs = worthKeeping(remembered.runs, dayOf(Date.now()));
      sound.apply(progress.sound);
    },
    proven(won) {
      badge = won;
    },
    lair: () => lair || badge,
    open() {
      if (lair) return;
      lair = true;
      save();
    },
    sound,
  };
}
