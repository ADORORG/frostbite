import type { Scene3, Show } from "../../src/view/show.ts";

// Shows a scene for so many seconds, from a time on. Six frames to a second: what is proved is that everything can be shown and gets where
// it goes, not each frame on the way, and every frame of the whole show counts on CI's clock.
export const frameStep = 1 / 6;
export const run = (
  show: Show,
  next: Scene3,
  seconds: number,
  from = 0,
): void => {
  show.set(next);
  for (let t = from; t < from + seconds; t += frameStep)
    show.frame(frameStep, t, 0.5);
};
