import type { RunInput } from "@frostbite/game-sdk/run-record";

import { broRules } from "../../src/rules/index.ts";
import { freshStage, startRun } from "../../src/rules/state.ts";
import { tickOnce } from "../../src/rules/tick.ts";
import type { State } from "../../src/rules/types.ts";

// A player who sees what is coming: every tick it tries, on a copy of the game played through the real rules, running on and each of several
// jumps (pressed now, held for a number of ticks), and does what keeps the hero out of harm over the next `horizon` ticks, preferring to run
// on. It stands for a good player; a stage it can clear without losing a life is a stage that can be cleared.
const horizon = 70;
const holds = [7, 12, 18, 25, 33, 42] as const;

const hold = (state: State, key: "jump" | "right", on: boolean): State => {
  const stepped = broRules.step(state, {
    data: { on: on ? 1 : 0, tick: state.tick },
    type: key,
  });
  if (!stepped.ok) throw new Error(stepped.reason);
  return stepped.state;
};

// The least the hero must gain in the horizon for a plan to count as getting on (a hero held up by a wall of ice is not getting on).
const progress = 700;

// How far the hero gets, with what it takes on the way, over the horizon, or null if it is hurt, falls or is held up.
function tryHold(state: State, ticks: number): number | null {
  let now = hold(state, "jump", true);
  for (let at = 0; at < horizon; at += 1) {
    if (at === ticks && now.controls.jump) now = hold(now, "jump", false);
    now = tickOnce(now);
    if (now.stage > state.stage || now.finishTick !== null) return 1_000_000;
    if (now.lives < state.lives || now.over) return null;
  }
  return now.hero.x - state.hero.x < progress
    ? null
    : now.hero.x + 300 * (now.stomps - state.stomps);
}

// The same for pressing nothing, read from `ahead`: the states that follow one another from the first (the one asked about) when nothing is
// pressed. It is asked again every tick, one tick further on, and the states are the same ones with one more at the end, so they are kept
// and extended by a tick rather than played again from the start (seventy ticks each time): about 2,100 ticks played for a stage, not 150,000.
function tryStay(ahead: State[]): number | null {
  const [state] = ahead;
  if (state === undefined) throw new Error("nothing to look ahead from");
  let now = state;
  for (let at = 1; at <= horizon; at += 1) {
    const known = ahead[at];
    now = known ?? tickOnce(now);
    if (known === undefined) ahead.push(now);
    if (now.stage > state.stage || now.finishTick !== null) return 1_000_000;
    if (now.lives < state.lives || now.over) return null;
  }
  return now.hero.x - state.hero.x < progress
    ? null
    : now.hero.x + 300 * (now.stomps - state.stomps);
}

export interface Played {
  readonly inputs: readonly RunInput[];
  readonly state: State;
}

// The state a stage begins in (with the lives and the rest as a fresh run's), to play one stage on its own.
export const startStage = (seed: number, stage: number): State => ({
  ...startRun(seed),
  ...freshStage(seed, stage),
  stage,
});

// Plays from `from` until `until` says to stop (or the hero is out of lives or time), choosing the controls each tick. The inputs are a
// legal run record when `from` is the start of a run.
export function plan(
  from: State,
  until: (state: State) => boolean,
  limit = 28_800,
): Played {
  let state = from;
  const inputs: RunInput[] = [];
  // The states ahead if nothing is pressed (see `tryStay`): known only until something is pressed, which changes what follows.
  let ahead: State[] = [];
  const press = (key: "jump" | "right", on: boolean): void => {
    const data = { on: on ? 1 : 0, tick: state.tick };
    state = hold(state, key, on);
    inputs.push({ data, type: key });
    ahead = [];
  };
  let releaseAt = -1;
  if (!state.controls.right) press("right", true);
  while (
    state.tick < limit &&
    !state.over &&
    state.finishTick === null &&
    !until(state)
  ) {
    if (state.controls.jump && state.tick >= releaseAt) press("jump", false);
    if (
      (state.hero.grounded || state.hero.coyote > 0) &&
      !state.controls.jump
    ) {
      const used = state.tick - (ahead[0]?.tick ?? state.tick);
      ahead = used < ahead.length ? ahead.slice(used) : [state];
      const stay = tryStay(ahead);
      if (stay === null) {
        let best: { score: number; ticks: number } | null = null;
        for (const ticks of holds) {
          const score = tryHold(state, ticks);
          if (score !== null && (best === null || score > best.score))
            best = { score, ticks };
        }
        if (best !== null) {
          press("jump", true);
          releaseAt = state.tick + best.ticks;
        }
      }
    }
    state = tickOnce(state);
  }
  const data = { tick: state.tick };
  const closed = broRules.step(state, { data, type: "end" });
  if (!closed.ok) throw new Error(closed.reason);
  return { inputs: [...inputs, { data, type: "end" }], state: closed.state };
}

export const playRun = (seed: number): Played =>
  plan(startRun(seed), () => false);
export const playStageOnce = (seed: number, stage: number): Played =>
  plan(startStage(seed, stage), (state) => state.stagesCleared > 0, 6_000);
