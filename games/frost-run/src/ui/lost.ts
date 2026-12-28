import { leads } from "../rules/leads.ts";
import { levelAt } from "../rules/levels.ts";
import type { Item, RunState } from "../rules/types.ts";
import type { Hint } from "../script/lines.ts";

// Help that comes by itself, more plainly each time: after so many seconds with nothing taken, a word; after as long again, an arrow; then a
// beam on everything that is left. Taking anything starts it over. A round is a minute long, so nobody is left looking for long; and
// when only a few are left they show themselves, for nobody enjoys looking for the last one.
export const patience = 5.5;
export const lastFew = 4;

export interface Help {
  readonly level: 0 | 1 | 2 | 3;
  // Whether this is the moment to say something.
  readonly say: Hint | null;
  // How plainly the treasure that is left should show itself, 0 to 1.
  readonly bright: number;
  // What to point at.
  readonly goal: Item | null;
}

const far = (item: Item, { player }: RunState): number =>
  Math.hypot(item.x - player.x, item.y - player.y);
const landOf = (round: number, x: number, y: number): number =>
  levelAt(round).land.findIndex(
    ([lx, ly, r]) => Math.hypot(x - lx, y - ly) <= r,
  );

// The nearest thing there is still to take.
export function goalOf(state: RunState): Item | null {
  let best: Item | null = null;
  for (const item of state.items)
    if (
      item.takenAt < 0 &&
      (best === null || far(item, state) < far(best, state))
    )
      best = item;
  return best;
}

// What somebody would say who wanted that one.
export function hintFor(item: Item, state: RunState): Hint {
  if ((state.crates[item.crate]?.brokenAt ?? 0) < 0) return "crate";
  if ((state.cages[item.cage]?.brokenAt ?? 0) < 0) return "cage";
  if (item.ghost) return "ghost";
  const { lastSafeX, lastSafeY } = state.player;
  if (
    landOf(state.round, item.x, item.y) !==
    landOf(state.round, lastSafeX, lastSafeY)
  )
    return "far";
  return item.kind;
}

export function createHelp(): {
  readonly update: (state: RunState, seconds: number) => Help;
  readonly reset: () => void;
} {
  let left = -1;
  let idle = 0;
  let told = 0;
  return {
    reset() {
      left = -1;
    },
    update(state, seconds) {
      const goal = state.phase === "play" ? goalOf(state) : null;
      if (goal === null) return { bright: 0, goal, level: 0, say: null };
      const now =
        state.round * 100 +
        state.items.filter((item) => item.takenAt < 0).length;
      if (now !== left) {
        left = now;
        idle = told = 0;
      }
      idle += seconds;
      const steps = Math.floor(idle / patience);
      const level = steps >= 3 ? 3 : steps === 2 ? 2 : steps === 1 ? 1 : 0;
      const fresh = level > told;
      told = Math.max(told, level);
      const few = now % 100 <= lastFew;
      return {
        bright: level >= 3 || few ? 1 : 0,
        goal,
        level: few && level < 2 ? 2 : level,
        say:
          fresh && leads[state.lead] !== undefined
            ? hintFor(goal, state)
            : null,
      };
    },
  };
}
