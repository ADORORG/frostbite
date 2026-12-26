import { describe, expect, it } from "vitest";

import { trophiesOf, watchTrophies } from "../src/card/trophies.ts";
import {
  allThings,
  type Doings,
  mostPoints,
  partNames,
  partsKept,
  partsOf,
  pointsOf,
  rankOf,
  ranks,
  worth,
} from "../src/page/grade.ts";
import {
  boards,
  dayOf,
  keptFor,
  packed,
  places,
  ranked,
  type Run,
  runLong,
  runOf,
  runsKept,
  worthKeeping,
} from "../src/page/runs.ts";
import { full, hopsPerLevel, novaCost } from "../src/rules/constants.ts";
import { milestoneIds } from "../src/rules/milestones.ts";
import { kartMoment, momentTicks } from "../src/rules/moments.ts";
import { allRelics } from "../src/rules/relics.ts";
import { allScrolls, allWalls } from "../src/rules/secrets.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { boardNames, partWords, rankWords } from "../src/script/board.ts";
import { driving, inLair, won } from "./support/second-states.ts";

// How well a run was played: the final score, the runs worth remembering and where they stand, and what is won along the way that no
// milestone marks.
const nothing: Doings = { eggs: 0, kart: 0, lair: 0, stars: 0, things: 0 };
const both: PlayState = {
  ...won(),
  bornAt: 9_000,
  bornHealth: full,
  bornTick: 9_400,
  eggs: 0b111,
  health: full,
  outAt: 9_100,
};

describe("the final score", () => {
  it("is nothing for nothing done, and full marks for both quests played as well as can be", () => {
    expect(pointsOf(partsOf(startRun(1), nothing))).toBe(0);
    const best = partsOf(both, {
      eggs: 200,
      kart: 100,
      lair: 180,
      stars: milestoneIds.length,
      things: allThings,
    });
    expect(best).toEqual([100, 100, 100, 100, 100]);
    expect(pointsOf(best)).toBe(mostPoints);
    expect(rankOf(pointsOf(best))).toBe("S");
    expect(worth.reduce((sum, one) => sum + one, 0) * 100).toBe(mostPoints);
  });

  it("goes up with how far the dragon gets, how fast, and how well it comes through", () => {
    const quest = (state: PlayState): number => partsOf(state, nothing)[0];
    const lone = quest({ ...startRun(1), eggs: 0b1 });
    const hatched = quest({ ...both, lair: null });
    const upstairs = quest({ ...both, ...inLair(2), eggs: 0b111 });
    expect(lone).toBeGreaterThan(0);
    expect(hatched).toBe(50);
    expect(hatched).toBeGreaterThan(lone);
    expect(upstairs).toBeGreaterThan(0);
    expect(quest(both)).toBe(100);
    const speed = (more: Partial<Doings>): number =>
      partsOf(both, { ...nothing, ...more })[1];
    // A third of it for each race; none for one not run, or run at a crawl.
    expect(speed({ kart: 60 })).toBe(33);
    expect(speed({ kart: 9_999 })).toBe(0);
    expect(speed({ kart: 285 })).toBeGreaterThan(speed({ kart: 400 }));
    expect(partsOf({ ...both, health: full / 2 }, nothing)[4]).toBe(75);
  });

  it("has a rank for every number of points, better for more, each with a name", () => {
    let last = "";
    const seen: string[] = [];
    for (let points = 0; points <= mostPoints; points += 100) {
      const rank = rankOf(points);
      if (rank !== last) seen.push(rank);
      last = rank;
    }
    expect(seen).toEqual([...ranks.map(([rank]) => rank)].reverse());
    for (const [rank] of ranks) expect(rankWords[rank]).not.toBe("");
    for (const part of partNames) expect(partWords[part]).not.toBe("");
  });

  it("is taken back from what was kept only as five marks out of a hundred", () => {
    expect(partsKept([1, 2, 3, 4, 100])).toEqual([1, 2, 3, 4, 100]);
    for (const bad of [
      null,
      "12345",
      [1, 2, 3, 4],
      [1, 2, 3, 4, 101],
      [1, 2, -3, 4, 5],
      [1, 2.5, 3, 4, 5],
      [1, 2, 3, "4", 5],
    ])
      expect(partsKept(bad)).toBeNull();
  });
});

const run = (more: Partial<Run> = {}): Run => ({
  ...runOf(both, "tiger", {
    day: 20_809,
    kart: 200,
    lair: 300,
    stars: 12,
  }),
  ...more,
});
describe("the runs worth remembering", () => {
  it("say what was done, and leave out the time of what was not", () => {
    expect(run()).toMatchObject({
      dragon: "tiger",
      eggs: 300,
      kart: 200,
      lair: 300,
      stars: 12,
    });
    expect(run().overall).toBe(pointsOf(run().parts));
    const early = runOf(startRun(1), "ice", {
      day: 20_809,
      kart: 0,
      lair: 77,
      stars: 0,
    });
    expect(early).toMatchObject({ eggs: 0, kart: 0, lair: 0, things: 0 });
  });

  it("stand in order on each board, the fastest first where it is a race, and only so many of them", () => {
    const runs = [30, 10, 0, 50, 40, 20, 60].map((kart, k) =>
      run({ kart, overall: kart * 10, score: k }),
    );
    const board = (by: string) => {
      const found = boards.find((one) => one.by === by);
      if (found === undefined) throw new Error(`no board ${by}`);
      return ranked(runs, found);
    };
    expect(board("kart").map((one) => one.kart)).toEqual([
      10, 20, 30, 40, 50, 60,
    ]);
    expect(board("overall").map((one) => one.kart)).toEqual([
      60, 50, 40, 30, 20, 10,
    ]);
    expect(boards[0]?.by).toBe("overall");
    for (const { by } of boards) expect(boardNames[by]).toHaveLength(2);
  });

  const today = 20_900;
  it("are kept for a year and no longer", () => {
    const [fresh, old, gone] = [0, keptFor - 1, keptFor].map((ago) =>
      run({ day: today - ago }),
    );
    const kept = worthKeeping(
      [fresh, old, gone].filter((one) => one !== undefined),
      today,
    );
    expect(kept).toEqual([fresh, old]);
    expect(dayOf(Date.UTC(2026, 11, 22, 23))).toBe(20_809);
  });

  it("are a hundred at most: the best at anything, and then the best by their final scores", () => {
    const many = Array.from({ length: 400 }, (_, k) =>
      run({ day: today, kart: 500 - k, overall: 9_000 - k * 10, score: 900 }),
    );
    const kept = worthKeeping(many, today);
    expect(kept).toHaveLength(places);
    // The fastest drives were the poorest runs, and still they stay.
    expect(kept).toEqual(expect.arrayContaining(many.slice(-5)));
    expect(kept).toEqual(expect.arrayContaining(many.slice(0, 90)));
    const nothingDone = run({
      dun: 0,
      eggs: 0,
      kart: 0,
      lair: 0,
      overall: 0,
      score: 0,
      stars: 0,
      things: 0,
    });
    expect(worthKeeping([nothingDone], nothingDone.day)).toEqual([]);
  });

  it("take very little room, and come back as they were", () => {
    const good = run();
    const full_ = Array.from({ length: places }, (_, k) =>
      run({ kart: k + 1 }),
    );
    expect(packed(full_).length).toBe(places * runLong);
    expect(packed(full_).length).toBeLessThan(4_096);
    expect(runsKept({ runs: packed(full_) })).toEqual(full_);
    // No more than there are places for, whatever was saved.
    expect(runsKept({ runs: packed([...full_, ...full_]) })).toHaveLength(
      places,
    );
    // A number too big for its place is the biggest that fits, and does not spill into the next.
    const [huge] = runsKept({ runs: packed([run({ score: 99_999_999 })]) });
    expect(huge).toMatchObject({ dun: good.dun, score: 36 ** 4 - 1 });
  });

  it("are left out where what was saved is not a run", () => {
    const line = packed([run()]);
    const notADragon = `${line.slice(0, 3)}z${line.slice(4)}`;
    const notMarks = `${line.slice(0, 4)}zz${line.slice(6)}`;
    expect(runsKept({ runs: notADragon + notMarks + line })).toEqual([run()]);
    // Cut off in the middle, the rest is still read.
    expect(runsKept({ runs: line + line.slice(0, 20) })).toEqual([run()]);
    for (const bad of [null, 4, {}, { runs: [run()] }, { runs: "No runs!" }])
      expect(runsKept(bad)).toEqual([]);
  });
});

describe("what is won along the way", () => {
  const start = { ...startRun(3), tick: 100 };

  it("is a card for each step up of each skill, the flute, the first full bar, every secret and the first quest", () => {
    expect(trophiesOf(start, start)).toEqual([]);
    expect(trophiesOf(start, { ...start, felt: [2, 1, 2] })).toEqual([
      "wings-1",
      "wings-2",
      "speed-1",
      "sight-1",
      "sight-2",
    ]);
    expect(
      trophiesOf(start, { ...start, plasma: start.plasma + novaCost * 9 }),
    ).toContain("nova-bar");
    const all = trophiesOf(start, {
      ...start,
      bornTick: 100,
      broken: allWalls,
      relics: allRelics,
      scrolls: allScrolls,
    });
    expect(all).toEqual(
      expect.arrayContaining(["all-secrets", "flute-whole", "quest-one"]),
    );
  });

  it("times the drive from the start light to the Lair's door, and from the last start again", () => {
    const watch = watchTrophies();
    const waits = momentTicks[kartMoment] ?? 0;
    const road = (tick: number, s: number): PlayState => ({
      ...driving({ s }),
      moment: kartMoment,
      momentAt: 900,
      tick,
    });
    expect(watch({ ...road(890, 0), phase: "out" })).toEqual([]);
    expect(watch(road(901, 0))).toEqual([]);
    let tick = 901;
    for (; tick < 900 + waits + 600; tick += 30) watch(road(tick, tick * 10));
    // Started again: the time is too.
    const again = { ...road(tick, 0), moment: 0 };
    expect(watch(again)).toEqual([]);
    const from = tick;
    for (; tick < from + 900; tick += 30)
      watch({ ...road(tick, (tick - from) * 10), moment: 0 });
    const door = { ...inLair(0), tick };
    expect(watch(door)).toEqual([{ id: "kart-time", seconds: 30 }]);
    expect(watch({ ...door, tick: tick + 30 })).toEqual([]);
  });

  it("compares nothing with another run, or with one taken up a long way on", () => {
    const watch = watchTrophies();
    watch(start);
    const grown = { ...start, felt: [0, 1, 0] as const, hops: hopsPerLevel };
    expect(watch({ ...grown, tick: 9_000 } as PlayState)).toEqual([]);
    expect(watch({ ...grown, tick: 12 } as PlayState)).toEqual([]);
  });
});
