import { replayRecord } from "@frostbite/game-sdk/replay";
import type { RunInput, RunRecord } from "@frostbite/game-sdk/run-record";
import { describe, expect, it } from "vitest";

import { maxTicks } from "../src/rules/constants.ts";
import { idOf } from "../src/rules/fighters.ts";
import { ww3Rules } from "../src/rules/index.ts";
import { letterOf, maxBatch, pack, unpack } from "../src/rules/inputs.ts";
import { sampleRun } from "../src/sample-run.ts";

// What the verifier refuses: every malformed input it can be sent, on either cabinet. A record the page did not make (by hand, or
// changed) is turned away with a reason rather than replayed into milestones it did not earn.

const record = (cabinet: string, inputs: readonly RunInput[]): RunRecord => ({
  ...sampleRun(),
  claims: [],
  config: { cabinet },
  inputs: [...inputs, { data: { t: 9_000 }, type: "end" }],
});
const reason = (cabinet: string, inputs: readonly RunInput[]): string => {
  const replayed = replayRecord(ww3Rules, record(cabinet, inputs));
  return replayed.ok ? "accepted" : `${replayed.reason}: ${replayed.detail}`;
};
const setup = {
  data: { f: [idOf("freddy-frost"), idOf("brotha-bynance")], k: 0, s: 0, t: 0 },
  type: "x",
};

describe("the verifier", () => {
  it("packs plays and reads them back, letter for letter", () => {
    const plays = [
      [3, { stick: 2 }],
      [3, { button: 1 }],
      [40, { stick: 8 }],
      [500, { button: 2 }],
    ] as const;
    expect(unpack(0, pack(0, plays))).toEqual(plays);
    expect(letterOf({ stick: 99 })).toBe("I");
    expect(letterOf({ button: 99 })).toBe("J");
  });

  it("refuses a batch it cannot read", () => {
    expect(unpack(0, "")).toMatch(/1 to/);
    expect(unpack(0, "1".repeat(maxBatch + 1))).toMatch(/1 to/);
    expect(unpack(0, "3Z")).toMatch(/does not know/);
    expect(unpack(0, "3A4")).toMatch(/without a letter/);
    expect(unpack(0, `${(maxTicks + 1).toString(36)}A`)).toMatch(/longest/);
  });

  it("turns away malformed inputs on an exhibition", () => {
    expect(
      reason("exhibition", [setup, { data: { p: 7, t: 1 }, type: "p" }]),
    ).toMatch(/string/);
    expect(
      reason("exhibition", [setup, { data: { p: "3Z", t: 1 }, type: "p" }]),
    ).toMatch(/does not know/);
    expect(
      reason("exhibition", [{ data: { f: [0], k: 0, s: 0, t: 0 }, type: "x" }]),
    ).not.toBe("accepted");
    expect(
      reason("exhibition", [
        { data: { f: [0, 1], k: 9, s: 0, t: 0 }, type: "x" },
      ]),
    ).not.toBe("accepted");
    expect(reason("exhibition", [setup, setup])).not.toBe("accepted");
    expect(
      reason("exhibition", [{ data: { c: 1, t: 0 }, type: "c" }]),
    ).not.toBe("accepted");
    expect(reason("exhibition", [{ data: { t: 0 }, type: "nope" }])).not.toBe(
      "accepted",
    );
    expect(
      reason("exhibition", [
        setup,
        { data: { p: "5A", t: 0 }, type: "p" },
        { data: { p: "1A", t: 6 }, type: "p" },
      ]),
    ).toBe("accepted");
  });

  it("turns away malformed inputs on a Road", () => {
    expect(reason("road", [{ data: { c: -1, t: 0 }, type: "c" }])).toMatch(
      /whole number/,
    );
    expect(reason("road", [{ data: { c: 99_999, t: 0 }, type: "c" }])).toMatch(
      /whole number/,
    );
    expect(reason("road", [setup])).toMatch(/no such input/);
    expect(
      reason("road", [
        { data: { c: idOf("sia-stables"), t: 0 }, type: "c" },
        { data: { c: 1, t: 1 }, type: "c" },
      ]),
    ).toBe("accepted");
    expect(
      reason("road", [
        { data: { c: 5, t: 9 }, type: "c" },
        { data: { c: 5, t: 3 }, type: "c" },
      ]),
    ).not.toBe("accepted");
    expect(
      replayRecord(ww3Rules, {
        ...record("road", []),
        config: { cabinet: "road", extra: 1 },
      }).ok,
    ).toBe(false);
    expect(replayRecord(ww3Rules, { ...record("arcade", []) }).ok).toBe(false);
  });
});
