import { describe, expect, it } from "vitest";

import { noStick } from "../src/rules/constants.ts";
import { idOf } from "../src/rules/fighters.ts";
import {
  answerTicks,
  answers,
  battlePress,
  battleTick,
  battleTicks,
  battleWon,
  startBattle,
} from "../src/rules/road/battle.ts";
import {
  bowlOver,
  bowlPress,
  bowlTick,
  bowlWon,
  lipTick,
  lipWindow,
  playersLip,
  startBowl,
} from "../src/rules/road/bowl.ts";
import { noDirection } from "../src/rules/road/dance.ts";
import { bowlBoss, showstopper } from "../src/rules/road/flags.ts";
import {
  allThree,
  battlePrize,
  danceBattle,
  danceClass,
  hoverGame,
  practiceFirst,
  stateBadges,
  walkPractice,
} from "../src/rules/road/practice.ts";
import {
  choose,
  pressOn,
  roadTo,
  startRoad,
  stickOn,
} from "../src/rules/road/road.ts";
import { enterShop, reason } from "../src/rules/road/shop.ts";
import { spar } from "../src/rules/road/spar.ts";
import { phase, type Drill, type RoadState } from "../src/rules/road/types.ts";

// Practice before the matches: a dance battle answered move for move on the beat, a game of H.O.V.E.R. in the bowl, and the first week's
// Road waiting for a walk, a class and a battle before its training, its match or a spar.

// A battle played: every answer on its beat (or none at all).
function battled(drill: Drill, answering: boolean): Drill {
  while (!battleTick(drill))
    if (answering && drill.tick === answerTicks[drill.at]) {
      const move = drill.code[drill.at] ?? 0;
      battlePress(drill, move & 3, move >> 2);
    }
  return drill;
}

// A game played: at each of the player's lips, the trick to land (or a hard one when setting), or nothing at all.
function bowled(drill: Drill, riding: boolean): Drill {
  while (!bowlTick(drill))
    if (riding && playersLip(drill.at) && drill.tick === lipTick(drill.at)) {
      const trick = drill.cue >= 0 ? drill.cue : 2 * 4 + 1;
      bowlPress(drill, trick & 3, trick >> 2);
    }
  return drill;
}

const onTheRoad = (): RoadState => {
  const road = startRoad(12);
  choose(road, idOf("sia-stables"));
  return road;
};

// Plays the practice on now to its end, pressing as `press` says each tick.
function practise(
  road: RoadState,
  press: (drill: Drill) => readonly [number, number] | null,
): RoadState {
  let now = road;
  while (now.phase === phase.practice && now.drill !== null) {
    const move = press(now.drill);
    if (move !== null) {
      stickOn(now, move[1]);
      pressOn(now, move[0]);
    }
    now = roadTo(now, now.tick + 1);
  }
  return now;
}

const perfectly = (drill: Drill): readonly [number, number] | null => {
  if (drill.gym === 9 && drill.tick === answerTicks[drill.at]) {
    const move = drill.code[drill.at] ?? 0;
    return [move & 3, move >> 2];
  }
  if (
    drill.gym === 10 &&
    playersLip(drill.at) &&
    drill.tick === lipTick(drill.at)
  )
    return drill.cue >= 0 ? [drill.cue & 3, drill.cue >> 2] : [1, 2];
  if (drill.gym === 7 && drill.tick % 15 === 0 && drill.tick > 0)
    return [2, noStick];
  return null;
};

describe("a dance battle", () => {
  it("is won by answering every move on its beat, and lost by standing still or pressing wrong", () => {
    const first = startBattle(0, 5);
    expect(first.code).toHaveLength(answers);
    expect(first.code.every((move) => move >> 2 === noDirection)).toBe(true);
    expect(
      startBattle(2, 5).code.some((move) => move >> 2 !== noDirection),
    ).toBe(true);
    const won = battled(startBattle(2, 9), true);
    expect(won.score).toBe(answers);
    expect(battleWon(won)).toBe(true);
    expect(won.tick).toBe(battleTicks);
    const still = battled(startBattle(0, 9), false);
    expect(still.misses).toBe(answers);
    expect(battleWon(still)).toBe(false);
    const wrong = startBattle(1, 3);
    while (wrong.tick < (answerTicks[0] ?? 0)) battleTick(wrong);
    battlePress(wrong, ((wrong.code[0] ?? 0) + 1) % 3, noDirection);
    expect([wrong.score, wrong.misses]).toEqual([0, 1]);
  });
});

describe("a game of H.O.V.E.R.", () => {
  it("is won by landing every trick, lost by never riding, and ignores a trick off the lip", () => {
    for (const rider of [0, 1, 2]) {
      const won = bowled(startBowl(rider, rider + 3), true);
      expect(bowlOver(won)).toBe(true);
      expect(won.misses).toBe(0);
      expect(bowlWon(won)).toBe(true);
    }
    const idle = bowled(startBowl(2, 4), false);
    expect(idle.misses).toBeGreaterThan(idle.score);
    expect(bowlWon(idle)).toBe(false);
    // The log: each lip's trick, landed or not, whose.
    expect(idle.code.every((entry) => entry < 72)).toBe(true);
    const early = startBowl(0, 1);
    const first = [0, 1, 2, 3].find((lip) => playersLip(lip)) ?? 1;
    while (early.at < first) bowlTick(early);
    bowlPress(early, 0, noDirection);
    expect(early.at).toBe(first);
    while (early.tick < lipTick(first) - lipWindow) bowlTick(early);
    bowlPress(early, 0, noDirection);
    expect(early.at).toBe(first + 1);
  });
});

describe("practice on the Road", () => {
  it("holds the first week's training, match and spars until a walk, a class and a battle are done", () => {
    let road = onTheRoad();
    expect(choose(road, 0)).toBe(practiceFirst);
    expect(choose(road, spar)).toBe(practiceFirst);
    expect(choose(road, walkPractice)).toBeNull();
    road = practise(road, perfectly);
    expect([road.phase, road.walks]).toEqual([phase.story, 1]);
    expect(road.catwalk).toBeGreaterThan(0);
    expect(choose(road, danceClass)).toBeNull();
    road = practise(road, () => null);
    expect([road.phase, road.classes, road.moves.length]).toEqual([
      phase.story,
      1,
      1,
    ]);
    // A battle from the shop goes back to the shop, and the prize is paid once per dancer.
    expect(choose(road, enterShop)).toBeNull();
    const before = road.dun;
    expect(choose(road, danceBattle)).toBeNull();
    road = practise(road, perfectly);
    expect([road.phase, road.fought, road.battles]).toEqual([phase.shop, 1, 1]);
    expect(road.dun).toBe(before + battlePrize);
    expect(road.ledger.slice(-2)).toEqual([reason.battle, battlePrize]);
    expect(choose(road, hoverGame)).toBeNull();
    road = practise(road, () => null);
    expect([road.played, road.bowl]).toEqual([1, 0]);
    expect(choose(road, 0)).toBeNull();
  });

  it("earns SHOWSTOPPER and BOWL BOSS for beating all three, and offers no more after", () => {
    let road = onTheRoad();
    for (const choice of [
      danceBattle,
      danceBattle,
      danceBattle,
      hoverGame,
      hoverGame,
      hoverGame,
    ]) {
      expect(choose(road, choice)).toBeNull();
      road = practise(road, perfectly);
    }
    expect([road.battles, road.bowl]).toEqual([allThree, allThree]);
    expect(stateBadges(road)).toEqual(
      expect.arrayContaining([showstopper, bowlBoss]),
    );
    expect(choose(road, danceBattle)).toMatch(/beaten/);
    expect(choose(road, hoverGame)).toMatch(/beaten/);
  });
});
