import { setUpSound } from "@frostbite/game-sdk/audio/setup";
import {
  finishRun,
  freshProgress,
  type Progress,
  restore,
  withSound,
} from "@frostbite/game-sdk/best-progress";
import type { GameClient } from "@frostbite/game-sdk/client";
import type { Pause } from "@frostbite/game-sdk/pause";

import { type EffectName, effects, track } from "../audio.ts";
import { element } from "./elements.ts";

// What the platform is asked to remember of a player, and nothing else: their best score, how loud they like it, and whether each share card
// comes up as it is won (their own choice, made on the card; it is only written down once they have said no).
export interface Kept {
  readonly cardsUp: boolean;
  readonly progress: Progress;
}

export const keptIn = (saved: unknown): Kept => ({
  cardsUp: !(
    typeof saved === "object" &&
    saved !== null &&
    "cardsUp" in saved &&
    saved.cardsUp === false
  ),
  progress: restore(saved),
});

export interface Keeping {
  // What is remembered of the player the game now has, in place of anything held.
  adopt(kept: Kept): void;
  best(): number;
  cardsUp(): boolean;
  // A run came to this score: whether it is the best yet.
  finish(score: number): boolean;
  showCards(on: boolean): void;
  readonly sound: ReturnType<typeof setUpSound<EffectName>>;
}

export function createKeeping(
  client: Pick<GameClient, "progress">,
  pause: Pause,
): Keeping {
  let progress: Progress = freshProgress;
  let cardsUp = true;
  const save = (): void =>
    void client.progress.save({
      best: progress.best,
      sound: progress.sound,
      ...(cardsUp ? {} : { cardsUp }),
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
    adopt(kept) {
      ({ cardsUp, progress } = kept);
      sound.apply(progress.sound);
    },
    best: () => progress.best,
    cardsUp: () => cardsUp,
    finish(score) {
      const done = finishRun(progress, score);
      progress = done.progress;
      save();
      return done.newBest;
    },
    showCards(on) {
      cardsUp = on;
      save();
    },
    sound,
  };
}
