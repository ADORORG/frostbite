import { replayRecord } from "@frostbite/game-sdk/replay";
import { describe, expect, it } from "vitest";

import { maxTicks } from "../src/rules/constants.ts";
import { dragonRules } from "../src/rules/index.ts";
import { movesOf } from "../src/rules/moves.ts";
import { sampleRun, sampleSeed } from "../src/sample-run.ts";
import { createRunSession } from "../src/session.ts";

// The session: the page's one way into a run. It records only the inputs the rules accept, with their ticks; it closes a run that ends
// by itself with an end on that tick, so a replay reaches the same ending; and it tells the page of each milestone once.
describe("a run session", () => {
  it("records only accepted inputs, each with its tick, and tells of each milestone once", () => {
    const told: string[] = [];
    const session = createRunSession({
      onEarned: (id) => told.push(id),
      seed: 3,
    });
    expect(session.input("act")).toMatchObject({ ok: false });
    expect(session.input("fire", { on: 1 })).toEqual({ ok: true });
    session.tick();
    session.tick();
    expect(session.clock()).toBe(2);
    expect(session.input("fire", { on: 0 })).toEqual({ ok: true });
    expect(told).toEqual(["first-flame"]);
    expect(session.earned()).toEqual(["first-flame"]);
    const record = session.record();
    expect(record.inputs).toEqual([{ data: "f12f0e", type: "moves" }]);
    expect(movesOf(record.inputs)).toEqual([
      { data: { on: 1, tick: 0 }, type: "fire" },
      { data: { on: 0, tick: 2 }, type: "fire" },
      { data: { tick: 2 }, type: "end" },
    ]);
    expect(session.state()).toMatchObject({ cause: "left", ended: true });
    expect(session.input("move", { way: 0 })).toMatchObject({
      ok: false,
      reason: "the run has ended",
    });
    session.tick();
    expect(session.clock()).toBe(2);
  });

  it("closes a run that ends by itself with an end on that very tick", () => {
    const session = createRunSession({ seed: 4 });
    let guard = 0;
    while (!session.state().ended && guard < maxTicks + 5) {
      session.tick();
      guard += 1;
    }
    expect(session.state()).toMatchObject({
      cause: "time",
      ended: true,
      tick: maxTicks,
    });
    const record = session.record();
    expect(movesOf(record.inputs).at(-1)).toEqual({
      data: { tick: maxTicks },
      type: "end",
    });
    const replay = replayRecord(dragonRules, record);
    expect(replay).toMatchObject({ ok: true, score: 0 });
  });
});

describe("the sample run", () => {
  it("replays to every milestone it claims, from its own seed", () => {
    const sample = sampleRun();
    expect(sample.seed).toBe(sampleSeed);
    const replay = replayRecord(dragonRules, sample);
    expect(replay.ok).toBe(true);
    if (!replay.ok) return;
    expect([...replay.earned].sort()).toEqual([...sample.claims].sort());
    expect(replay.earned).toHaveLength(38);
    expect(replay.score).toBeGreaterThan(9_000);
  });
});
