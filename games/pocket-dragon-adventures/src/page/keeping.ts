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
import { element } from "./elements.ts";

// What the platform is asked to remember, and nothing else: the best score, how loud the player likes it, and whether they have won the
// first quest, which opens the second.
export interface Keeping {
  best(): number;
  // A run came to this score: whether it is the best yet.
  finish(score: number): boolean;
  // What was remembered, once the platform has said.
  join(progress: Progress, lair: boolean): void;
  // Whether the second quest may be chosen; and the first has just been won, so it may.
  lair(): boolean;
  open(): void;
  readonly sound: ReturnType<typeof setUpSound<EffectName>>;
}

export function createKeeping(
  client: Pick<GameClient, "progress">,
  pause: Pause,
): Keeping {
  let progress: Progress = freshProgress;
  let lair = false;
  const save = (): void =>
    void client.progress.save({
      best: progress.best,
      lair,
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
    finish(score) {
      const done = finishRun(progress, score);
      progress = done.progress;
      save();
      return done.newBest;
    },
    join(remembered, opened) {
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
