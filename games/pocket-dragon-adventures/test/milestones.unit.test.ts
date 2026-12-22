import { describe, expect, it } from "vitest";

import {
  breathCount,
  hoardCount,
  maxTicks,
  parTicks,
} from "../src/rules/constants.ts";
import {
  allRunes,
  allTraps,
  allVines,
  crossingBraziers,
  crossingRing,
  cryptBraziers,
  depthsPotions,
} from "../src/rules/level.ts";
import { earnedBy, milestoneIds } from "../src/rules/milestones.ts";
import { startChase } from "../src/rules/chase.ts";
import { startLair } from "../src/rules/quests.ts";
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
  bornAt: 9_000,
  bornDry: true,
  bornHealth: 600,
  bornTick: 9_400,
  outAt: 100,
};

describe("the milestones", () => {
  it("are forty, each with a medallion (the platform's own tests hold the manifest to the same list)", () => {
    expect(milestoneIds).toHaveLength(40);
    expect(new Set(milestoneIds).size).toBe(40);
    expect(Object.keys(markNames).sort()).toEqual([...milestoneIds].sort());
  });

  it("start with none, and each is earned by its own event", () => {
    expect(earns({})).toEqual([]);
    expect(earns({ breathed: true })).toEqual(["first-flame"]);
    expect(earns({ shards: 1 })).toEqual(["first-shard"]);
    expect(earns({ plasma: 1 })).toEqual(["first-plasma"]);
    expect(earns({ read: 0b001 })).toEqual(["first-rune"]);
    expect(earns({ lit: 0b1 })).toEqual(["first-brazier"]);
    expect(earns({ lit: crossingBraziers })).toEqual([
      "first-brazier",
      "light-the-way",
    ]);
    expect(earns({ rolls: 1 })).toEqual(["first-roll"]);
    expect(earns({ dodgedLaser: true })).toEqual(["laser-dodger"]);
    expect(earns({ dark: allTraps })).toEqual(["runes-dark"]);
    expect(earns({ eggs: 0b001 })).toEqual(["violet-egg"]);
    expect(earns({ found: 0b01 })).toEqual([]);
    expect(earns({ found: depthsPotions })).toEqual(["both-potions"]);
    expect(earns({ burnt: 0b1 })).toEqual([]);
    expect(earns({ burnt: allVines })).toEqual(["vine-burner"]);
    expect(earns({ lit: cryptBraziers })).toEqual([
      "first-brazier",
      "crypt-lit",
    ]);
    expect(earns({ eggs: 0b010 })).toEqual(["cyan-egg"]);
    expect(earns({ read: allRunes })).toContain("rune-scholar");
    expect(
      earns({ eggs: 0b011, lit: crossingBraziers, read: allRunes }),
    ).toContain("shrine-open");
    expect(earns({ eggs: 0b100 })).toEqual(["shrine-open", "heart-egg"]);
    expect(earns({ shards: 2 ** 12 - 1 })).toEqual([
      "first-shard",
      "shard-dozen",
    ]);
    expect(earns({ shards: 2 ** 11 - 1 })).toEqual(["first-shard"]);
    expect(earns({ shards: 2 ** 24 - 1 })).toContain("all-shards");
    expect(earns({ hoppedLava: true })).toEqual(["hopper"]);
    expect(earns({ dodgedBlade: true })).toEqual(["blade-roll"]);
    expect(earns({ breaths: breathCount - 1 })).toEqual([]);
    expect(earns({ breaths: breathCount })).toEqual(["fire-breather"]);
  });

  it("count the plasma gathered and the novas let loose", () => {
    const ring = crossingRing.reduce(
      (words, index) => {
        const next = [...words];
        next[Math.floor(index / 30)] =
          (next[Math.floor(index / 30)] ?? 0) | (1 << (index % 30));
        return next;
      },
      base.motes.map(() => 0),
    );
    expect(earns({ motes: ring, plasma: 8 })).toEqual([
      "first-plasma",
      "crossing-ring",
    ]);
    expect(earns({ plasma: 39 })).toEqual(["first-plasma"]);
    expect(earns({ plasma: 40 })).toEqual(["first-plasma", "plasma-trail"]);
    expect(earns({ plasma: hoardCount })).toEqual([
      "first-plasma",
      "plasma-trail",
      "plasma-hoard",
    ]);
    expect(earns({ bestBlast: 2, novas: 1 })).toEqual([]);
    expect(earns({ bestBlast: 3, novas: 1 })).toEqual(["nova-blast"]);
    expect(earns({ novas: 2 })).toEqual(["double-nova"]);
  });

  it("judge the way out and the hatching", () => {
    expect(earns({ outAt: 50, well: true })).toEqual([
      "escaped",
      "outran-it",
      "sure-footed",
      "untouched",
      "healthy-escape",
    ]);
    expect(earns({ outAt: 50 })).not.toContain("healthy-escape");
    expect(
      earns({
        caught: 1,
        health: 300,
        outAt: 50,
        scorched: true,
        scratched: true,
      }),
    ).toEqual(["escaped"]);
    expect(earns({ health: 500, outAt: 50, scratched: true })).toEqual([
      "escaped",
      "outran-it",
      "sure-footed",
    ]);
    // Judged as it was when they hatched, whatever happens after.
    expect(earns({ ...hatched, drunk: 3, tick: maxTicks - 10 })).toEqual([
      "escaped",
      "outran-it",
      "sure-footed",
      "untouched",
      "hatched",
      "no-potion",
      "swift",
    ]);
    expect(earns({ ...hatched, bornDry: false })).not.toContain("no-potion");
    expect(earns({ ...hatched, bornAt: 15_000 })).not.toContain("swift");
    expect(earns({ cause: "fainted", ended: true })).toEqual([]);
  });
});

describe("the second quest's milestones", () => {
  const { chase, lair } = startLair(4);
  it("are earned by getting there, driving there, and what becomes of the rocket", () => {
    expect(earns({ climbs: 1 })).toEqual(["sky-garden"]);
    expect(earnedBy(startLair(4))).toEqual(["defus-lair"]);
    if (lair === null) throw new Error("there is no Lair");
    const { chase: driven } = startChase({ ...startLair(4), moment: 0 });
    expect(chase).toBeNull();
    expect(earns({ chase: driven, lair, phase: "chase" })).toEqual([
      "defus-lair",
    ]);
    expect(earns({ chase: driven, lair, phase: "lair" })).toEqual([
      "defus-lair",
      "diesel-dragon",
    ]);
    expect(earns({ lair: { ...lair, rockets: 1, spilled: true } })).toEqual([
      "defus-lair",
      "eggs-saved",
    ]);
    expect(earns({ lair: { ...lair, spilled: true } })).toEqual([
      "defus-lair",
      "eggs-saved",
      "first-rocket",
    ]);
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
    const won = scoreOf({ ...base, ...hatched, bornAt: parTicks - 1_500 });
    expect(won).toBe(1_500 + 2_000 + 300 + 100);
  });
});
