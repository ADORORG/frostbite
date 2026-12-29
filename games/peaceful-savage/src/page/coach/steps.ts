import { breathInTicks, ticksPerSecond } from "../../rules/constants.ts";
import { stepOf, stepsOf } from "../../rules/moment.ts";
import { breathSlack } from "../../rules/state.ts";
import type { Moment, PlayState } from "../../rules/types.ts";
import type { Line } from "../../script/speech.ts";
import {
  beatSteps,
  breathSteps,
  centreStep,
  chooseSteps,
  countSteps,
  huddleStep,
  keySteps,
  leanStep,
} from "../../script/steps.ts";

// What to do at this very step of a challenge, in the words of whoever you play: which key, and when. It changes as the step does: a beat
// missed is said another way, a breath is counted while it is held, and the word to let go comes when letting go will land.
export interface StepSaying {
  readonly key: string;
  readonly line: Line;
}

const names = ["cup", "comb", "knot", "knock", "split", "letgo"];

// Whether the last thing that happened is that this step went wrong.
const wentWrong = (
  state: PlayState,
  moment: Moment,
  kinds: readonly string[],
): boolean =>
  state.news !== null &&
  state.news.tick >= moment.since &&
  kinds.includes(state.news.kind);

function breathing(state: PlayState, moment: Moment): StepSaying {
  if (moment.exhaleUntil >= 0) return { key: "out", line: breathSteps.out };
  if (moment.holding < 0)
    return wentWrong(state, moment, ["breath-miss"])
      ? { key: "missed", line: breathSteps.missed }
      : { key: "in", line: breathSteps.in };
  const held = state.tick - moment.holding;
  if (held >= breathInTicks - Math.min(15, breathSlack(state)))
    return { key: "letgo", line: breathSteps.letGo };
  const count = Math.floor(held / ticksPerSecond);
  return {
    key: `held${String(count)}`,
    line: countSteps[count] ?? breathSteps.in,
  };
}

export function stepSaying(state: PlayState): StepSaying | null {
  const { moment } = state;
  const step = stepOf(state);
  if (moment === null || step === null) return null;
  const at = (key: string, line: Line): StepSaying => ({
    key: `${String(moment.step)}:${key}`,
    line,
  });
  switch (step.kind) {
    case "beat": {
      if (moment.misses >= 3 && moment.kind !== "finale")
        return at("leave", beatSteps.leave);
      if (wentWrong(state, moment, ["beat-miss"]))
        return at("missed", beatSteps.missed);
      // How a beat works is said at the first of each challenge until a few have landed; after that, only which hand-key it is.
      const first =
        stepsOf(moment).findIndex(({ kind }) => kind === "beat") ===
        moment.step;
      const learnt = state.beatsGood + state.beatsPerfect >= 6;
      return at(
        "beat",
        first && !learnt
          ? beatSteps.first
          : (keySteps[names.indexOf(step.key)] ?? beatSteps.first),
      );
    }
    case "breath": {
      const { key, line } = breathing(state, moment);
      return at(key, line);
    }
    case "choose": {
      if (wentWrong(state, moment, ["reflected", "tricked"]))
        return at("tricked", chooseSteps.tricked);
      return at(
        "choose",
        chooseSteps[
          moment.kind === "grey"
            ? "snake"
            : moment.kind === "finale"
              ? "giant"
              : "family"
        ],
      );
    }
    case "centre":
      return at("centre", centreStep);
    case "huddle":
      return at("huddle", huddleStep);
    case "lean":
      return at("lean", leanStep);
  }
}
