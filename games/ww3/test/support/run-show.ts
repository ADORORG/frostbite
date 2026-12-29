import type { Scene3, Show } from "../../src/view/show.ts";

// Shows a scene for so many seconds, a frame every `step`. The long flights go by in bigger steps: what is proved of them is that they get
// there, not each frame on the way.
export const run = (
  show: Show,
  next: Scene3,
  seconds: number,
  step = 1 / 15,
): void => {
  show.set(next);
  for (let t = 0; t < seconds; t += step) show.frame(step, t, 0.5);
};
