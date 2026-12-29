import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { ww3Rules } from "../../src/rules/index.ts";

// Replays a record with the published rules, as the platform does: the earned milestones and the score it reaches, or why it failed.
export function replay(record: RunRecord): {
  readonly earned: readonly string[];
  readonly score: number | null;
} {
  const started = ww3Rules.init(record.seed, record.config);
  if (!started.ok) throw new Error(started.reason);
  let state = started.state;
  record.inputs.forEach((input, at) => {
    const stepped = ww3Rules.step(state, input);
    if (!stepped.ok)
      throw new Error(`input ${String(at)} (${input.type}): ${stepped.reason}`);
    state = stepped.state;
  });
  return {
    earned: ww3Rules.earned(state),
    score: ww3Rules.score?.(state) ?? null,
  };
}
