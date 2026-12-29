import { replayRecord } from "@frostbite/game-sdk/replay";
import {
  canonicalJson,
  maxRunRecordBytes,
} from "@frostbite/game-sdk/run-record";
import { describe, expect, it } from "vitest";

import { dragonRules } from "../src/rules/index.ts";
import { milestoneIds } from "../src/rules/milestones.ts";
import { playBot } from "./support/bot.ts";
import { carefulPlan, quickPlan, wholePlan } from "./support/plan.ts";

// Fairness: bots that play through the session as a player would earn every milestone between them; every one of their runs replays to
// exactly what it earned, well inside the platform's limit on a record's size; and quick, careless play still reaches the end.
const runs = [
  ...[1, 3, 7].map((seed) => ({ plan: carefulPlan, seed })),
  ...[4, 6].map((seed) => ({ plan: quickPlan, seed })),
  ...[1, 9].map((seed) => ({ plan: wholePlan, seed })),
].map(({ plan, seed }) => playBot(plan, seed));

describe("the bots", () => {
  it("earn every milestone between them", () => {
    const earned = new Set(runs.flatMap((run) => run.earned));
    expect(milestoneIds.filter((id) => !earned.has(id))).toEqual([]);
  });

  it("save every egg on every run, and every run replays to what it earned", () => {
    for (const run of runs) {
      expect(run.state.cause).toBe("hatched");
      const replay = replayRecord(dragonRules, run.record);
      expect(replay.ok).toBe(true);
      if (!replay.ok) continue;
      expect([...replay.earned].sort()).toEqual([...run.earned].sort());
      expect(replay.score).toBe(dragonRules.score?.(run.state));
      expect(canonicalJson(run.record).length).toBeLessThan(
        maxRunRecordBytes / 5,
      );
    }
  });

  it("find quick play scores less than careful play, which takes everything", () => {
    const [careful] = runs;
    const quick = runs[3];
    expect(careful?.earned.length ?? 0).toBeGreaterThan(
      quick?.earned.length ?? 0,
    );
    expect(careful?.earned).toContain("all-shards");
  });
});
