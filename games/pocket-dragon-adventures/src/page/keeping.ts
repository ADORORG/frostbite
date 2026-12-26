import { setUpSound } from "@frostbite/game-sdk/audio/setup";
import {
  finishRun,
  freshProgress,
  withSound,
  type Progress,
} from "@frostbite/game-sdk/best-progress";
import type { GameClient } from "@frostbite/game-sdk/client";
import type { Pause } from "@frostbite/game-sdk/pause";

import { type EffectName, effects, track } from "../audio.ts";
import type { CardFacts } from "../card/facts.ts";
import { element } from "./elements.ts";
import { type Registered, unregistered } from "./register.ts";
import { dayOf, packed, type Run, worthKeeping } from "./runs.ts";

// What the platform is asked to remember, and nothing else: the best score, how loud the player likes it, whether they have won the
// first quest (which opens the second), the cards they have won, the runs on the leaderboard, and their place in the cards' register.
interface Remembered {
  readonly progress: Progress;
  readonly lair: boolean;
  readonly cards: readonly CardFacts[];
  readonly runs: readonly Run[];
  readonly register: Registered;
}
export interface Keeping {
  best(): number;
  // A run came to this score: whether it is the best yet.
  finish(score: number): boolean;
  // What was remembered, once the platform has said.
  join(remembered: Remembered): void;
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
  readonly sound: ReturnType<typeof setUpSound<EffectName>>;
}

export function createKeeping(
  client: Pick<GameClient, "progress">,
  pause: Pause,
): Keeping {
  let progress: Progress = freshProgress;
  let lair = false;
  let cards: readonly CardFacts[] = [];
  let runs: readonly Run[] = [];
  let register = unregistered;
  const save = (): void =>
    void client.progress.save({
      best: progress.best,
      cards: cards.map(({ won, ...card }) => ({
        ...card,
        ...(won === undefined ? {} : { won: { ...won } }),
      })),
      lair,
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
    join(remembered) {
      cards = [...remembered.cards, ...cards];
      runs = worthKeeping([...remembered.runs, ...runs], dayOf(Date.now()));
      ({ progress } = remembered);
      lair = lair || remembered.lair;
      // (A card won before the platform answered was given a number for the while; the one that was kept is the player's.)
      if (remembered.register.owner > 0) ({ register } = remembered);
      sound.apply(progress.sound);
    },
    lair: () => lair,
    open() {
      if (lair) return;
      lair = true;
      save();
    },
    sound,
  };
}
