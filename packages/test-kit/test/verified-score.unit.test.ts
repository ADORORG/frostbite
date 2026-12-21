import type { GameVerifier, RunRecord } from "@frostbite/game-sdk/run-record";
import { describe, expect, it } from "vitest";

import { expectVerifiedScore } from "../src/verified-score.ts";

// A run that adds numbers and has ended once it reaches three; its score is the total.
const rules: GameVerifier<number> = {
  earned: () => [],
  id: "adder",
  init: (seed) =>
    seed === 0 ? { ok: false, reason: "no seed" } : { ok: true, state: 0 },
  score: (total) => (total >= 3 ? total : null),
  step: (total, input) =>
    typeof input.data === "number"
      ? { ok: true, state: total + input.data }
      : { ok: false, reason: "add takes a number" },
  version: 1,
};

const sample = (change: Partial<RunRecord> = {}): RunRecord => ({
  claims: [],
  config: {},
  gameId: "adder",
  inputs: [{ data: 4, type: "add" }],
  schemaVersion: 1,
  seed: 5,
  verifier: "adder",
  verifierVersion: 1,
  ...change,
});

describe("the verified score check", () => {
  it("passes a game whose screen shows the score the replay reads", () => {
    expectVerifiedScore(rules, sample(), (total) => total);
  });

  it("fails a game whose screen shows another number", () => {
    expect(() =>
      expectVerifiedScore(rules, sample(), (total) => total + 1),
    ).toThrow();
  });

  it("fails a game that gives a score to a run that has not ended", () => {
    const early = { ...rules, score: (total: number) => total };
    expect(() =>
      expectVerifiedScore(early, sample(), (total) => total),
    ).toThrow();
  });

  it.each([
    [sample({ seed: 0 }), "no seed"],
    [sample({ inputs: [{ type: "add" }] }), "add takes a number"],
  ])("says why a sample the rules refuse cannot be checked", (record, why) => {
    expect(() => expectVerifiedScore(rules, record, (total) => total)).toThrow(
      why,
    );
  });
});
