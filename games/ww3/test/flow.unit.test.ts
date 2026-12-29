import { describe, expect, it } from "vitest";

import { specialButton } from "../src/rules/constants.ts";
import { idOf } from "../src/rules/fighters.ts";
import { createMatch } from "../src/rules/match/create.ts";
import { canFlow, enterFlow, flowTicks } from "../src/rules/match/flow.ts";
import { hurt } from "../src/rules/match/land.ts";
import { stepMatch, withButton } from "../src/rules/match/tick.ts";
import {
  event,
  matchKind,
  mode,
  stip,
  type MatchState,
  type Wrestler,
} from "../src/rules/match/types.ts";
import { flag } from "../src/rules/road/flags.ts";
import {
  breathAt,
  breathGym,
  breathPress,
  breathTicks,
  calmFrom,
  flowDays,
  meditate,
  perDay,
  sleep,
} from "../src/rules/road/flow.ts";
import { choose, pressOn, roadTo, startRoad } from "../src/rules/road/road.ts";
import { enterShop } from "../src/rules/road/shop.ts";
import { phase, type RoadState } from "../src/rules/road/types.ts";

// Flow State, in the rules: meditating on the Road (a breath to press on each turn, three calm meditations a day, a night's sleep
// keeping the streak), earning it after six days, and using it in a match as a shield that stands the wrestler up and turns the fight.

const onTheRoad = (): RoadState => {
  const road = startRoad(41);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  return road;
};

// One meditation, pressing on every breath's turn (calm) or never (restless).
function meditation(road: RoadState, calm: boolean): RoadState {
  expect(choose(road, meditate)).toBeNull();
  expect(road.phase).toBe(phase.meditate);
  let now = road;
  for (let tick = 0; tick < breathTicks + 2; tick += 1) {
    const drill = now.drill;
    if (calm && drill !== null && drill.tick === breathAt(drill.at))
      pressOn(now, 0);
    now = roadTo(now, now.tick + 1);
  }
  return now;
}

describe("meditating on the Road", () => {
  it("is a breathing exercise: a press on each breath's turn counts, any other press is out of rhythm", () => {
    let road = onTheRoad();
    expect(choose(road, meditate)).toBeNull();
    const drill = road.drill;
    expect(drill?.gym).toBe(breathGym);
    if (drill === null) return;
    breathPress(drill);
    expect(drill.misses).toBe(1);
    drill.tick = breathAt(0);
    breathPress(drill);
    expect(drill.score).toBe(1);
    expect(calmFrom(drill)).toBe(false);
    road = roadTo(road, road.tick + breathTicks + 1);
    expect(road.phase).toBe(phase.story);
    expect(road.calm).toBe(0);
  });

  it("counts three calm meditations a day, then asks for sleep, and goes back to the high street from a store", () => {
    let road = onTheRoad();
    for (let time = 0; time < perDay; time += 1) road = meditation(road, true);
    expect(road.calm).toBe(perDay);
    expect(choose(road, meditate)).toMatch(/sleep/);
    expect(choose(road, enterShop)).toBeNull();
    expect(road.phase).toBe(phase.shop);
    expect(choose(road, sleep)).toBeNull();
    expect(road.day).toBe(2);
    expect(road.streak).toBe(1);
    road = meditation(road, false);
    expect(road.phase).toBe(phase.shop);
    expect(road.calm).toBe(0);
  });

  it("keeps a streak only on days with three calm meditations, and gives Flow State after six in a row", () => {
    let road = onTheRoad();
    road = meditation(road, true);
    choose(road, sleep);
    expect(road.streak).toBe(0);
    for (let day = 0; day < flowDays; day += 1) {
      for (let time = 0; time < perDay; time += 1)
        road = meditation(road, true);
      expect(road.flow).toBe(0);
      choose(road, sleep);
    }
    expect(road.streak).toBe(flowDays);
    expect(road.flow).toBe(1);
    expect(road.flags & flag("flow-state")).not.toBe(0);
    choose(road, sleep);
    expect(road.streak).toBe(0);
    expect(road.flow).toBe(1);
  });
});

const shielded = (flow: boolean): MatchState =>
  createMatch(
    {
      entrants: [
        { cpu: false, fighter: idOf("freddy-frost"), flow, level: 0, team: 0 },
        { cpu: true, fighter: idOf("brotha-bynance"), level: 0, team: 1 },
      ],
      kind: matchKind.singles,
      stip: stip.none,
    },
    23,
  );
function pair(match: MatchState): [Wrestler, Wrestler] {
  const [you, rival] = match.wrestlers;
  if (you === undefined || rival === undefined) throw new Error("no wrestlers");
  return [you, rival];
}

describe("Flow State in a match", () => {
  it("is ready only for a wrestler who earned it, and Special while down raises the shield once", () => {
    expect(canFlow(shielded(false), 0)).toBe(false);
    let match = shielded(true);
    expect(canFlow(match, 0)).toBe(true);
    const [you] = pair(match);
    you.mode = mode.down;
    you.timer = 90;
    you.health = 100;
    match = withButton(match, 0, specialButton);
    const [after] = pair(match);
    expect(after.flow).toBe(2);
    expect(after.flowing).toBe(flowTicks);
    expect(after.mode).not.toBe(mode.down);
    expect(after.health).toBe(100 + Math.floor(after.maxHealth / 4));
    expect(match.events.map((code) => Math.floor(code / 16))).toContain(
      event.flow,
    );
    expect(canFlow(match, 0)).toBe(false);
    enterFlow(match, 0);
    enterFlow(match, 9);
    expect(pair(match)[0].flowing).toBe(flowTicks);
    match = stepMatch(match);
    expect(pair(match)[0].flowing).toBe(flowTicks - 1);
  });

  it("raises the shield on Special when standing with nothing to grab", () => {
    let match = shielded(true);
    const [you, rival] = pair(match);
    rival.x = you.x + 9_000;
    match = withButton(match, 0, specialButton);
    expect(pair(match)[0].flow).toBe(2);
  });

  it("makes what the shielded give half again as hard, and what they take a quarter", () => {
    const [you, rival] = pair(shielded(true));
    rival.health = 1_000;
    const plain = hurt(you, rival, 100, 0);
    you.flowing = 10;
    rival.health = 1_000;
    expect(hurt(you, rival, 100, 0)).toBe(Math.floor((plain * 3) / 2));
    you.flowing = 0;
    rival.flowing = 10;
    expect(hurt(you, rival, 100, 0)).toBe(Math.floor(plain / 4));
  });
});
