import type { Hands } from "./controls.ts";
import type { Play } from "./run.ts";
import type { Ground } from "./steer.ts";

// The player's hands joined to the run: each move reaches the run only while one is being played (not paused, not over), and makes its
// sound. Start, End and Pause belong to the page, so they are handed in.
export interface HandsTo {
  readonly current: () => Play | null;
  readonly running: () => boolean;
  readonly playing: () => boolean;
  readonly sfx: (effect: "fire" | "hop" | "roll") => void;
  readonly start: () => void;
  readonly end: () => void;
  readonly pause: () => void;
  readonly forward: () => Ground;
}

export function joinHands(to: HandsTo): Hands {
  const move = (effect: "hop" | "roll"): void => {
    if (!to.playing()) return;
    to.current()?.[effect]();
    to.sfx(effect);
  };
  return {
    act: () => void (to.playing() && to.current()?.act()),
    blast: (on) => {
      if (to.playing() || !on) to.current()?.blast(on);
      if (on && to.playing()) to.sfx("fire");
    },
    drink: () => void (to.playing() && to.current()?.drink()),
    end: to.end,
    fire: (on) => {
      if (to.playing() || !on) to.current()?.fire(on);
      if (on && to.playing()) to.sfx("fire");
    },
    hop: () => move("hop"),
    fly: (on) => {
      if (to.playing() || !on) to.current()?.fly(on);
    },
    nova: () => void (to.playing() && to.current()?.nova()),
    pause: to.pause,
    roll: () => move("roll"),
    running: to.running,
    start: to.start,
    vision: () => void (to.playing() && to.current()?.vision()),
    call: () => void (to.playing() && to.current()?.call()),
    steer: (push, fast) => {
      if (to.running()) to.current()?.steer(push, to.forward(), fast);
    },
  };
}
