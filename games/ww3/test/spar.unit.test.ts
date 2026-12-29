import { describe, expect, it } from "vitest";

import {
  daysLine,
  homeOf,
  neighbourName,
  promptFor,
} from "../src/app-spots.ts";
import { homes } from "../src/rules/fighter-types.ts";
import { fighterAt, idOf } from "../src/rules/fighters.ts";
import { sleep } from "../src/rules/road/flow.ts";
import { choose, roadTo, startRoad } from "../src/rules/road/road.ts";
import { enterShop } from "../src/rules/road/shop.ts";
import { spar, sparXp } from "../src/rules/road/spar.ts";
import { phase, type RoadState } from "../src/rules/road/types.ts";
import { practiceWords } from "../src/ui/practice-words.ts";
import { townWords } from "../src/ui/town-words.ts";
import { frontOf } from "../src/world/town-map.ts";

// Sparring at the Sparring Grounds (a practice match once a day against someone from home, for a little experience and nothing else),
// and what every spot in town offers on the Road as it stands.

// On the street in week one, with the week's practice done (the Sparring Grounds wait for it).
const onTheRoad = (): RoadState => {
  const road = startRoad(9);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  Object.assign(road, { classes: 1, fought: 1, walks: 1 });
  return road;
};
// Plays a spar out to its end (the player standing still), and the Road after it.
function sparOut(road: RoadState): RoadState {
  let now = road;
  for (let tick = 0; tick < 40_000 && now.sparring; tick += 1)
    now = roadTo(now, now.tick + 1);
  return now;
}

describe("sparring", () => {
  it("is a practice singles match against someone from home, once a day, paying experience and nothing else", () => {
    const road = onTheRoad();
    road.momentum = 300;
    const before = {
      clout: road.clout,
      dun: road.dun,
      ledger: road.ledger.length,
    };
    expect(choose(road, spar)).toBeNull();
    expect(road.phase).toBe(phase.match);
    expect(road.sparring).toBe(true);
    const [you, partner] = road.match?.wrestlers ?? [];
    expect(you?.fighter).toBe(road.fighter);
    expect(fighterAt(partner?.fighter ?? 0).home).toBe(
      fighterAt(road.fighter).home,
    );
    const after = sparOut(road);
    expect(after.sparring).toBe(false);
    expect(after.match).toBeNull();
    expect(after.phase).toBe(phase.story);
    expect([sparXp.won, sparXp.lost]).toContain(after.xp);
    expect(after.momentum).toBe(300);
    expect(after.clout).toBe(before.clout);
    expect(after.dun).toBe(before.dun);
    expect(after.ledger).toHaveLength(before.ledger);
    expect(choose(after, spar)).toMatch(/sleep/);
    expect(choose(after, sleep)).toBeNull();
    expect(choose(after, enterShop)).toBeNull();
    expect(choose(after, spar)).toBeNull();
    expect(sparOut(after).phase).toBe(phase.shop);
  });
});

describe("what each spot offers", () => {
  it("lets the player into their own start pad only, and names everyone else's", () => {
    const road = onTheRoad();
    const mine = homeOf(road);
    expect(homes[mine]).toBe(fighterAt(road.fighter).home);
    const door = (kind: Parameters<typeof frontOf>[0], which: number) =>
      promptFor({ at: frontOf(kind, which), kind: "front" }, road);
    expect(door("home", mine)).toEqual([townWords.goHome, true]);
    const other = door("home", (mine + 1) % homes.length);
    expect(other?.[0]).toContain(townWords.theirs);
    expect(other?.[1]).toBe(false);
    expect(promptFor(null, road)).toBeNull();
    expect(promptFor({ at: 99, kind: "front" }, road)).toBeNull();
    road.fighter = -5;
    expect(homeOf(road)).toBe(0);
  });

  it("offers each park its own thing: meditation, a spar once a day, and the Hover Park's bowl", () => {
    const road = onTheRoad();
    const park = (which: number) =>
      promptFor({ at: frontOf("park", which), kind: "front" }, road);
    expect(park(0)?.[0]).toContain(townWords.meditate);
    expect(park(1)).toEqual([townWords.spar, true]);
    expect(park(2)).toEqual([practiceWords.parkPrompt, true]);
    road.calm = 3;
    road.sparred = road.day;
    expect(park(0)).toEqual([townWords.rested, false]);
    expect(park(1)).toEqual([townWords.sparredToday, false]);
  });

  it("names the stores, the gyms and the shuttle, says when one is shut, and offers the rooms' spots", () => {
    const road = onTheRoad();
    const front = (kind: Parameters<typeof frontOf>[0], which: number) =>
      promptFor({ at: frontOf(kind, which), kind: "front" }, road);
    expect(front("store", 0)?.[0]).toContain("GM Café");
    expect(front("gym", 0)?.[0]).toContain(townWords.trainAt);
    expect(front("shuttle", 0)).toEqual([townWords.shuttleLater, false]);
    for (const kind of ["counter", "tv", "bed", "exit"] as const)
      expect(promptFor({ kind }, road)?.[1]).toBe(true);
    expect(promptFor({ at: 0, kind: "neighbour" }, road)?.[0]).toContain(
      neighbourName(road, 0),
    );
    expect(neighbourName(road, 99)).toBe("");
    road.phase = phase.gym;
    expect(front("store", 0)?.[1]).toBe(false);
    road.week = 5;
    expect(front("gym", 0)).toEqual([townWords.gymsShut, false]);
    expect(front("shuttle", 0)).toEqual([townWords.shuttle, true]);
    expect(daysLine(road)).toContain(townWords.flowStreak);
    road.flow = 1;
    expect(daysLine(road)).toContain(townWords.flowReady);
  });
});
