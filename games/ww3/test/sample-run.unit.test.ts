import { replayRecord } from "@frostbite/game-sdk/replay";
import { describe, expect, it } from "vitest";

import { ww3Rules } from "../src/rules/index.ts";
import { milestoneIds } from "../src/rules/road/flags.ts";
import { sampleRun } from "../src/sample-run.ts";

describe("the run the verifier is shown with", () => {
  it("is legal, and earns exactly the milestones it claims, every one a real milestone", () => {
    const record = sampleRun();
    expect(replayRecord(ww3Rules, record)).toMatchObject({
      earned: record.claims,
      ok: true,
    });
    for (const claim of record.claims) expect(milestoneIds).toContain(claim);
  });

  it("is a plain record, with the rules' own names, and ends the run", () => {
    const record = sampleRun();
    expect(record.verifier).toBe(ww3Rules.id);
    expect(record.verifierVersion).toBe(ww3Rules.version);
    expect(record.inputs.at(-1)?.type).toBe("end");
  });
});
