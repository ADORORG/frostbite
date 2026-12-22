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

// What the platform is asked to remember, and nothing else: the best score, and how loud the player likes it.
export interface Keeping {
  best(): number;
  // A run came to this score: whether it is the best yet.
  finish(score: number): boolean;
  // What was remembered, once the platform has said.
  join(progress: Progress): void;
  readonly sound: ReturnType<typeof setUpSound<EffectName>>;
}

export function createKeeping(
  client: Pick<GameClient, "progress">,
  pause: Pause,
): Keeping {
  let progress: Progress = freshProgress;
  const save = (): void =>
    void client.progress.save({ best: progress.best, sound: progress.sound });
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
    join(remembered) {
      progress = remembered;
      sound.apply(progress.sound);
    },
    sound,
  };
}
