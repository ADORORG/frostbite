import { dragonRules } from "../../src/rules/index.ts";
import { movesOf } from "../../src/rules/moves.ts";
import { type QuestId, settingsOf } from "../../src/rules/quests.ts";
import { advanceTo } from "../../src/rules/tick.ts";
import type { PlayState } from "../../src/rules/types.ts";
import { playBot } from "./bot.ts";
import type { Step } from "./plan.ts";

// A whole run as a list of states, for the view's and the page's tests: the run a bot plays, replayed input by input, with a state every
// `every` ticks between them. The view is shown each of them in turn, as the page would.
export function timelineOf(
  plan: readonly Step[],
  seed: number,
  every = 30,
  quest: QuestId = "depths",
): PlayState[] {
  const bot = playBot(plan, seed, undefined, quest);
  const init = dragonRules.init(seed, settingsOf(quest));
  if (!init.ok) throw new Error(init.reason);
  let state = init.state;
  const states: PlayState[] = [state];
  for (const input of movesOf(bot.record.inputs)) {
    const tick = input.data.tick ?? state.tick;
    for (let at = state.tick + every; at < tick; at += every)
      states.push((state = advanceTo(state, at)));
    const stepped = dragonRules.step(state, input);
    if (!stepped.ok) throw new Error(stepped.reason);
    state = stepped.state;
    states.push(state);
  }
  return states;
}

// The state at a tick of a list (the last at or before it).
export function stateAt(states: readonly PlayState[], tick: number): PlayState {
  let found = states[0];
  for (const state of states) if (state.tick <= tick) found = state;
  if (found === undefined) throw new Error("an empty timeline");
  return found;
}
