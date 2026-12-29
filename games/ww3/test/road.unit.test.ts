import { describe, expect, it } from "vitest";

import { roster } from "../src/roster/index.ts";
import {
  called,
  calledBy,
  callings,
  fateBase,
  fated,
  fateSymbols,
} from "../src/rules/fate.ts";
import { fighterAt, idOf, playable } from "../src/rules/fighters.ts";
import { callingOf } from "../src/ui/calling.ts";
import {
  bookOf,
  danceCount,
  learn,
  lessonFor,
  lessonPress,
  lessonTick,
  mastered,
  signatures,
  startLesson,
  stepsOf,
  studio,
  tierOf,
} from "../src/rules/road/dance.ts";
import { startDrill } from "../src/rules/road/drills.ts";
import { choose, copyRoad, startRoad } from "../src/rules/road/road.ts";
import {
  arcadePrice,
  assets,
  buy,
  enterShop,
  gearPrices,
  homePrices,
  lattePrice,
  reason,
  shopping,
  startDun,
  tapeClout,
} from "../src/rules/road/shop.ts";
import { phase, type Phase, type RoadState } from "../src/rules/road/types.ts";

// The Road's new places in the rules: the Fate Gate, the high street's stores and their $DUN, and the Dance Studio.

const onTheRoad = (): RoadState => {
  const road = startRoad(77);
  expect(choose(road, idOf("sia-stables"))).toBeNull();
  return road;
};

describe("the Fate Gate", () => {
  it("matches a symbol to a playable wrestler, and the same luck always to the same one", () => {
    for (let symbol = 0; symbol < fateSymbols; symbol += 1)
      expect(playable(fated(5, symbol))).toBe(true);
    expect(fated(5, 3)).toBe(fated(5, 3));
    const road = startRoad(9);
    expect(choose(road, fateBase + 4)).toBeNull();
    expect(road.fated).toBe(true);
    expect(road.phase).toBe(phase.story);
    expect(choose(startRoad(9), fateBase + fateSymbols)).toBe(
      "no such wrestler",
    );
  });

  it("calls to each symbol's own kind: forty who have most of what it stands for, a different pair for each, and the first to everybody", () => {
    expect(callings).toHaveLength(fateSymbols);
    expect(new Set(callings.map(String)).size).toBe(fateSymbols);
    expect(calledBy(0)).toHaveLength(257);
    const average = (symbol: number, stat: number): number => {
      const pool = calledBy(symbol);
      return (
        pool.reduce((sum, at) => sum + (fighterAt(at).stats[stat] ?? 0), 0) /
        pool.length
      );
    };
    callings.forEach((calling, symbol) => {
      if (calling === null) return;
      expect(calledBy(symbol)).toHaveLength(called);
      const [first, second] = calling;
      expect(average(symbol, first)).toBeGreaterThan(average(0, first));
      // (Few are both quick and strong; but whoever is called for both has more of the second than those the first alone would call.)
      const others = callings
        .map((other, at) => [other, at] as const)
        .filter(([other]) => other?.[0] === first && other[1] !== second);
      const without =
        others.reduce((sum, [, at]) => sum + average(at, second), 0) /
        others.length;
      expect(average(symbol, second)).toBeGreaterThan(without);
      for (let luck = 0; luck < 90; luck += 1)
        expect(calledBy(symbol)).toContain(fated(luck, symbol));
    });
    // The panel's numbers are those of the ones who might answer.
    expect(callingOf(8).stats[0]).toBe(Math.round(average(8, 0) * 10));
    expect(callingOf(0).many).toBe(257);
  });

  it("has the HUSS triplets at the end of the roster, one face and three sizes of trouble", () => {
    const trio = ["huss", "also-huss", "still-huss"].map(idOf);
    expect(trio).toEqual([256, 257, 258]);
    const [one, ...others] = trio.map((at) => roster[at]);
    for (const other of others) {
      expect(other?.look.gear).toBe("alarm");
      expect(other?.look.skin).toBe(one?.look.skin);
      expect(other?.name).toContain("HUSS");
    }
  });
});

describe("$DUN and the high street", () => {
  it("starts with a signing bonus on the ledger", () => {
    const road = startRoad(1);
    expect(road.dun).toBe(startDun);
    expect(road.ledger).toEqual([reason.start, startDun]);
  });

  it("walks into the shop from the story and back out", () => {
    const road = onTheRoad();
    expect(choose(road, 7)).toBe("go on with 0, or 1 for the shop");
    expect(choose(road, enterShop)).toBeNull();
    expect(road.phase).toBe(phase.shop);
    expect(choose(road, shopping.leave)).toBeNull();
    expect(road.phase).not.toBe(phase.shop);
  });

  it("sells gear and homes in tiers, never twice past the top or beyond the $DUN", () => {
    const road = onTheRoad();
    road.dun = 100_000;
    for (const price of gearPrices) {
      const before = road.dun;
      expect(buy(road, shopping.gear)).toBeNull();
      expect(before - road.dun).toBe(price);
    }
    expect(buy(road, shopping.gear)).toBe("nothing more to buy there");
    for (let tier = 0; tier < homePrices.length; tier += 1)
      expect(buy(road, shopping.home)).toBeNull();
    expect(road.home).toBe(homePrices.length);
    expect(road.flags).not.toBe(0);
    expect(assets(road)).toBeGreaterThan(0);
    const broke = onTheRoad();
    broke.dun = 10;
    expect(buy(broke, shopping.gear)).toBe("not enough $DUN");
  });

  it("runs each errand once a week", () => {
    const road = onTheRoad();
    const momentum = road.momentum;
    expect(buy(road, shopping.cafe)).toBeNull();
    expect(road.momentum).toBeGreaterThan(momentum);
    expect(buy(road, shopping.cafe)).toBe("once a week");
    const xp = road.xp;
    expect(buy(road, shopping.arcade)).toBeNull();
    expect(road.xp).toBeGreaterThan(xp);
    const clout = road.clout;
    expect(buy(road, shopping.tape)).toBeNull();
    expect(road.clout).toBe(clout + tapeClout);
    expect(road.ledger.slice(-6)).toEqual([
      reason.cafe,
      -lattePrice,
      reason.arcade,
      -arcadePrice,
      reason.tape,
      -30,
    ]);
    expect(buy(road, 9)).toBe("nothing like that on the high street");
    const poor = onTheRoad();
    poor.dun = 0;
    expect(buy(poor, shopping.arcade)).toBe("not enough $DUN");
    expect(copyRoad(road).ledger).toEqual(road.ledger);
  });
});

describe("the Road's screens", () => {
  it("refuse a choice that is not one of theirs", () => {
    const road = onTheRoad();
    const refusals: [Phase, number, string][] = [
      [phase.inspect, 2, "go on with 0"],
      [phase.drilled, 1, "go on with 0"],
      [phase.gym, 4, "a gym is 0 to 3"],
      [phase.gym, -1, "a gym is 0 to 3"],
      [phase.book, 2, "a booking is 0 or 1"],
      [phase.picks, 4, "picks are 0 to 3"],
      [phase.picks, -1, "picks are 0 to 3"],
      [phase.undercard, 1, "go on with 0"],
      [phase.bet, 99, "that bet is not on offer"],
      [phase.result, 1, "go on with 0"],
    ];
    for (const [now, choice, reason] of refusals) {
      road.phase = now;
      expect(choose(road, choice)).toBe(reason);
    }
    road.phase = phase.match;
    expect(choose(road, 0)).not.toBeNull();
  });
});

describe("the Dance Studio", () => {
  it("has sixty-nine dances in three tiers, each eight steps on the beat", () => {
    expect(tierOf(0)).toBe(1);
    expect(tierOf(danceCount - 1)).toBe(3);
    for (let dance = 0; dance < danceCount; dance += 1)
      expect(stepsOf(dance)).toHaveLength(8);
    expect(stepsOf(1).every((step) => step >> 2 === 8)).toBe(true);
    expect(
      new Set(Array.from({ length: 23 }, (_, at) => bookOf(3, at))).size,
    ).toBe(23);
  });

  it("scores a step hit on the beat and misses the rest", () => {
    const drill = startDrill(studio, 1);
    startLesson(drill, 0);
    const cue = drill.cue;
    drill.tick = drill.cueAt;
    lessonPress(drill, cue & 3, cue >> 2);
    expect(drill.score).toBe(1);
    lessonPress(drill, cue & 3, cue >> 2);
    expect(drill.misses).toBe(1);
    drill.tick = drill.cueAt + 5;
    lessonTick(drill);
    expect(drill.at).toBe(1);
    drill.tick = drill.cueAt + 5;
    lessonTick(drill);
    expect(drill.misses).toBe(2);
  });

  it("keeps the best stars for each dance, and goes on with one until it is mastered", () => {
    const road = onTheRoad();
    const first = lessonFor(road);
    learn(road, first, 1);
    expect(lessonFor(road)).toBe(first);
    learn(road, first, 3);
    learn(road, first, 0);
    expect(mastered(road)).toBe(1);
    expect(lessonFor(road)).not.toBe(first);
    for (const dance of [5, 6, 7]) learn(road, dance, 3);
    expect(signatures(road)).toBe(3);
  });
});
