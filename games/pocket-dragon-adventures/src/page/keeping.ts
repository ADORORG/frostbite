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
import { dayOf, packed, type Run, worthKeeping } from "./runs.ts";

// What the platform is asked to remember, and nothing else: the best score, how loud the player likes it, whether they have won the
// first quest (which opens the second), the cards they have won, and the runs on the leaderboard.
export interface Keeping {
  best(): number;
  // A run came to this score: whether it is the best yet.
  finish(score: number): boolean;
  // What was remembered, once the platform has said.
  join(
    progress: Progress,
    lair: boolean,
    cards?: readonly CardFacts[],
    runs?: readonly Run[],
  ): void;
  // Whether the second quest may be chosen; and the first has just been won, so it may.
  lair(): boolean;
  open(): void;
  // The cards won, kept with the rest; and the runs that have a place on the leaderboard, this one among them if it has.
  cards(cards: readonly CardFacts[]): void;
  ran(run: Run): void;
  runs(): readonly Run[];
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
  const save = (): void =>
    void client.progress.save({
      best: progress.best,
      cards: cards.map((card) => ({ ...card })),
      lair,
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
    join(remembered, opened, kept = [], raced = []) {
      cards = [...kept, ...cards];
      runs = worthKeeping([...raced, ...runs], dayOf(Date.now()));
      progress = remembered;
      lair = lair || opened;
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
