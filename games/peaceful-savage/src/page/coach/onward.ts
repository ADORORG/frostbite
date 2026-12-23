import { ticksPerSecond } from "../../rules/constants.ts";
import type { PlayState } from "../../rules/types.ts";
import { arrowLines, type Next, nextLines } from "../../script/onward.ts";
import { nextOf } from "../../view/compass.ts";
import type { Saying } from "./saying.ts";

// What to do next. As soon as one thing is done, whoever you play says what they think comes next, in their own words ("Maybe I should go
// check on Daddy"). Nine seconds with nothing done and arrows of light are laid there (nudge.ts), and somebody says to follow them; and
// for as long as the story stands still, it is said again now and then, one way and the other.
export interface Onward {
  clear(): void;
  // Whether what comes next has still to be said.
  pending(): boolean;
  // `tugging` is whether the arrows are laid; `free` whether they may speak now.
  next(state: PlayState, tugging: boolean, free: boolean): Saying | null;
}

// A breath after something is done before what comes next is said; and how long the story stands still before it is said again.
const breath = 14;
export const remindTicks = ticksPerSecond * 18;
// Said again less often the longer it goes on: somebody looking round the house knows by now.
const patience = (times: number): number =>
  remindTicks * Math.min(3, 1 + Math.max(0, times - 1) * 0.6);

// How far the story has come, as far as what comes next goes: it changes each time a step of it is done. Which of the lost is nearest may
// change with every room walked through, and is not a step.
export function stageOf(state: PlayState, what: Next): string {
  const healed = state.greys.filter((grey) => grey.healed).length;
  if (what === "grey") return `grey${String(healed)}`;
  if (what in nextLines) return `family${String(state.party.length)}`;
  return what;
}

export function createOnward(): Onward {
  const said = new Set<string>();
  let stage = "";
  let since = 0;
  let pointed = -1;
  let turn = 0;
  let was = false;
  let waiting = true;
  return {
    pending: () => waiting,
    clear() {
      said.clear();
      stage = "";
      pointed = -1;
      was = false;
      waiting = true;
    },
    next(state, tugging, free) {
      const next = nextOf(state);
      const starts = tugging && !was;
      if (starts) {
        pointed = -1;
        turn = 0;
      }
      was = tugging;
      if (next === null || state.lead === null) return null;
      const { what } = next;
      const now = stageOf(state, what);
      if (now !== stage) {
        stage = now;
        since = state.tick;
      }
      const line = nextLines[state.lead][what];
      // A snake, or a thread, is a new thing only once; after that the count of the threads says enough (see `threadLines`).
      const once = what === "grey" || what === "thread" ? what : now;
      waiting = line !== undefined && !said.has(once);
      if (!free) return null;
      if (waiting && line !== undefined && state.tick - since >= breath) {
        said.add(once);
        waiting = false;
        return { key: `next:${now}`, line };
      }
      if (!tugging || (pointed >= 0 && state.tick - pointed < patience(turn)))
        return null;
      pointed = state.tick;
      turn += 1;
      return {
        key: `way:${now}`,
        line: turn % 2 === 0 ? (line ?? arrowLines[what]) : arrowLines[what],
      };
    },
  };
}
