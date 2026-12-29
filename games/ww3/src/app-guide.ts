import type { Quest } from "./app-goals.ts";
import { wayTo } from "./world/nav.ts";
import { doorAt } from "./world/town-map.ts";
import type { Walker } from "./world/walker.ts";

// Help that comes by itself: when the player has stood with nothing pressed for nine seconds, two arrows of light in the air by their
// side show which way the quest is for a while, and fade; and again after nine more. The way is the way there on foot, round whatever is
// between; from inside a room it is out of the door. Doing anything at all sends them away.

export const waits = 9;
const showing = 7;
const fades = 1.1;

// How plain the arrows are after `idle` seconds of nothing (0 to 1).
export function arrowsAt(idle: number): number {
  const into = (idle % (waits + showing)) - waits;
  if (into <= 0) return 0;
  return Math.max(0, Math.min(1, into / 0.5, (showing - into) / fades));
}

export interface Guide {
  // Which way (as the walker's own yaw), and how plain (0 to 1).
  readonly yaw: number;
  readonly much: number;
}

export interface Helper {
  // The player did something.
  stir(): void;
  // Moves on by `dt` seconds with nothing done: where the arrows point, if they are out. `fresh` is called as they come out.
  frame(
    walker: Walker,
    quest: Quest,
    dt: number,
    fresh: (time: number) => void,
  ): Guide | null;
  // How long nothing has been done (seconds).
  idle(): number;
}

// Which way to set off for a front's door: toward the first corner of the way there that is more than a step off.
export function yawTo(walker: Walker, front: number): number {
  if (walker.where !== "town") return 0;
  const [x, z] = doorAt(front);
  const corners = [...wayTo([walker.x, walker.z], [x, z]), [x, z] as const];
  const [tx, tz] = corners.find(
    ([cx, cz]) => Math.hypot(cx - walker.x, cz - walker.z) > 3,
  ) ?? [x, z];
  return Math.atan2(tx - walker.x, tz - walker.z);
}

export function createHelper(): Helper {
  let idle = 0;
  let times = 0;
  let yaw = 0;
  let out = false;
  return {
    frame(walker, quest, dt, fresh) {
      idle += dt;
      const much = arrowsAt(idle);
      if (much <= 0) {
        out = false;
        return null;
      }
      if (!out) {
        out = true;
        yaw = yawTo(walker, quest.at);
        fresh(times);
        times += 1;
      }
      return { much, yaw };
    },
    idle: () => idle,
    stir() {
      idle = 0;
      out = false;
    },
  };
}
