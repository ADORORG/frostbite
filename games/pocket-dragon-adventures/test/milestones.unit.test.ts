import { describe, expect, it } from "vitest";

import { maxTicks } from "../src/rules/constants.ts";
import {
  allRunes,
  allTraps,
  allVines,
  crossingBraziers,
  cryptBraziers,
} from "../src/rules/level.ts";
import { earnedBy, milestoneIds } from "../src/rules/milestones.ts";
import { scoreOf } from "../src/rules/score.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { markNames } from "../src/page/badges.ts";

// The milestones: each decided by the run's state alone, each by its own event, and the same list in the rules, the manifest and the
// badges. And the score, one number from what the run found and how it ended.
const base = startRun(11);
const earns = (more: Partial<PlayState>): readonly string[] =>
  earnedBy({ ...base, ...more });
const hatched: Partial<PlayState> = {
  cause: "hatched",
  ended: true,
  outAt: 100,
};

describe("the milestones", () => {
  it("are twenty-three, each with a medallion (the platform's own tests hold the manifest to the same list)", () => {
    expect(milestoneIds).toHaveLength(23);
    expect(new Set(milestoneIds).size).toBe(23);
    expect(Object.keys(markNames).sort()).toEqual([...milestoneIds].sort());
  });

  it("start with none, and each is earned by its own event", () => {
    expect(earns({})).toEqual([]);
    expect(earns({ breathed: true })).toEqual(["first-flame"]);
    expect(earns({ shards: 1 })).toEqual(["first-shard"]);
    expect(earns({ read: 0b001 })).toEqual(["first-rune"]);
    expect(earns({ lit: crossingBraziers })).toEqual(["light-the-way"]);
    expect(earns({ dodgedLaser: true })).toEqual(["laser-dodger"]);
    expect(earns({ dark: allTraps })).toEqual(["runes-dark"]);
    expect(earns({ eggs: 0b001 })).toEqual(["violet-egg"]);
    expect(earns({ burnt: allVines })).toEqual(["vine-burner"]);
    expect(earns({ lit: cryptBraziers })).toEqual(["crypt-lit"]);
    expect(earns({ eggs: 0b010 })).toEqual(["cyan-egg"]);
    expect(earns({ read: allRunes })).toContain("rune-scholar");
    expect(
      earns({ eggs: 0b011, lit: crossingBraziers, read: allRunes }),
    ).toContain("shrine-open");
    expect(earns({ eggs: 0b100 })).toEqual(["shrine-open", "heart-egg"]);
    expect(earns({ shards: 2 ** 24 - 1 })).toContain("all-shards");
    expect(earns({ hoppedLava: true })).toEqual(["hopper"]);
    expect(earns({ dodgedBlade: true })).toEqual(["blade-roll"]);
  });

  it("judge the way out and the hatching", () => {
    expect(earns({ outAt: 50 })).toEqual([
      "escaped",
      "outran-it",
      "sure-footed",
      "untouched",
    ]);
    expect(
      earns({ caught: 1, outAt: 50, scorched: true, scratched: true }),
    ).toEqual(["escaped"]);
    expect(earns({ outAt: 50, scratched: true })).toEqual([
      "escaped",
      "outran-it",
      "sure-footed",
    ]);
    expect(earns({ ...hatched, tick: maxTicks - 10 })).toContain("hatched");
    expect(earns({ ...hatched, drunk: 1, tick: maxTicks - 10 })).not.toContain(
      "no-potion",
    );
    expect(earns({ ...hatched, tick: 9_000 })).toContain("swift");
    expect(earns({ ...hatched, tick: 15_000 })).not.toContain("swift");
    expect(earns({ cause: "fainted", ended: true })).toEqual([]);
  });
});

describe("the score", () => {
  it("counts what was found, getting out, and a hatching with health and time to spare", () => {
    expect(scoreOf(base)).toBe(0);
    expect(
      scoreOf({ ...base, eggs: 0b111, lit: 0b11, read: 0b1, shards: 0b111 }),
    ).toBe(3_000 + 80 + 150 + 150);
    expect(scoreOf({ ...base, burnt: 0b1, dark: 0b11 })).toBe(90);
    expect(scoreOf({ ...base, outAt: 5 })).toBe(1_500);
    const won = scoreOf({
      ...base,
      ...hatched,
      health: 600,
      tick: maxTicks - 1_500,
    });
    expect(won).toBe(1_500 + 2_000 + 300 + 100);
  });
});
