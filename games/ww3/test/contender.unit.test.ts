// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { createCallOut, walkScene } from "../src/app-contender.ts";
import { questFor } from "../src/app-goals.ts";
import { idOf } from "../src/rules/fighters.ts";
import {
  accept,
  acceptChallenge,
  calledOut,
  mainEventOn,
  ratingNeeded,
  ratingOf,
  ticketCap,
  ticketsFor,
} from "../src/rules/road/contender.ts";
import { catWalk } from "../src/rules/road/flags.ts";
import { roadRules } from "../src/rules/road/index.ts";
import { choose, startRoad } from "../src/rules/road/road.ts";
import { reason, shopping, enterShop } from "../src/rules/road/shop.ts";
import { phase, type RoadState } from "../src/rules/road/types.ts";
import { contenderWords, ratingLine } from "../src/ui/contender.ts";
import { createOverlay } from "../src/ui/explore.ts";
import { frontOf } from "../src/world/town-map.ts";
import { createWalker } from "../src/world/walker.ts";

// The main event, earned: off from week five until the player's power and badges make them a contender, then the top contender's call
// out, accepted for the ticket sales, and the town papered with it; and the quest box's goals while they work toward it.

const atWeekFive = (): RoadState => {
  const road = startRoad(4);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  road.week = 5;
  road.phase = phase.story;
  return road;
};
const ready = (road: RoadState): RoadState => {
  road.xp = 1_350;
  road.practice = ratingNeeded;
  return road;
};

describe("the main event, earned", () => {
  it("is not the question before week five, and is off after it until the fight is made", () => {
    const road = atWeekFive();
    road.week = 3;
    expect(mainEventOn(road)).toBe(true);
    expect(calledOut(ready(road))).toBe(false);
    road.week = 5;
    road.xp = 0;
    road.practice = 0;
    expect(ratingOf(road)).toBeLessThan(ratingNeeded);
    expect(mainEventOn(road)).toBe(false);
    expect(choose(road, 0)).toMatch(/no main event yet/);
    expect(choose(road, acceptChallenge)).toMatch(/not called you out/);
    expect(choose(road, enterShop)).toBeNull();
    expect(choose(road, shopping.leave)).toBeNull();
    expect(road.phase).toBe(phase.story);
  });

  it("is made once the top contender calls the player out and they accept: the tickets sell, and the main event is on", () => {
    const road = ready(atWeekFive());
    expect(calledOut(road)).toBe(true);
    const dun = road.dun;
    const sold = ticketsFor(road);
    expect(choose(road, acceptChallenge)).toBeNull();
    expect(road.contender).toBe(1);
    expect(road.tickets).toBe(sold);
    expect(road.dun).toBe(dun + sold);
    expect(road.ledger.slice(-2)).toEqual([reason.tickets, sold]);
    expect(calledOut(road)).toBe(false);
    expect(accept(road)).not.toBeNull();
    expect(choose(road, 0)).toBeNull();
    expect(road.phase).toBe(phase.picks);
  });

  it("sells no more tickets than the cap, however big the name", () => {
    const road = ready(atWeekFive());
    road.clout = 1_000_000;
    expect(ticketsFor(road)).toBe(ticketCap);
  });

  it("counts CAT WALK as a badge and a milestone once a walkout has the style", () => {
    const road = ready(atWeekFive());
    const before = ratingOf(road);
    road.catwalk = 500;
    expect(ratingOf(road)).toBe(before + 2);
    expect(roadRules.earned(road)).toContain(catWalk);
    road.catwalk = 499;
    expect(roadRules.earned(road)).not.toContain(catWalk);
  });
});

describe("the call-out, on the walking screens", () => {
  it("comes up once a day when the player is a contender; accepting makes the fight and says so; not yet puts it off", () => {
    const overlay = createOverlay(() => undefined);
    document.body.replaceChildren(overlay.root);
    const chosen: number[] = [];
    const road = ready(atWeekFive());
    const callOut = createCallOut(overlay, (choice) => {
      chosen.push(choice);
      return choose(road, choice) === null;
    });
    callOut.frame(road);
    expect(overlay.open()).toBe(true);
    expect(overlay.root.textContent).toContain(contenderWords.calledOut);
    // Not yet: the card goes, and does not come back the same day.
    [...overlay.root.querySelectorAll("button")]
      .find((button) => button.textContent === contenderWords.later)
      ?.click();
    expect(overlay.open()).toBe(false);
    callOut.frame(road);
    expect(overlay.open()).toBe(false);
    // The next day it is back, and accepting makes the fight.
    road.day += 1;
    callOut.frame(road);
    [...overlay.root.querySelectorAll("button")]
      .find((button) => button.textContent === contenderWords.accept)
      ?.click();
    expect(chosen).toEqual([acceptChallenge]);
    expect(road.contender).toBe(1);
    expect(overlay.root.textContent).toContain(contenderWords.made);
    callOut.reset();
    callOut.frame(road);
    expect(overlay.open()).toBe(false);
    expect(ratingLine(road)).toContain(contenderWords.rating);
  });

  it("puts the walker's place on screen: a store, home, the Underground, or the town with the posters once the fight is made", () => {
    const road = ready(atWeekFive());
    const walker = createWalker();
    const stroll = { look: 0, moving: false, x: 0, yaw: 0, z: 0 };
    for (const where of ["store", "home", "under", "town"] as const) {
      walker.where = where;
      expect(walkScene(road, walker, stroll, 0, []).kind).toBe(where);
    }
    expect(walkScene(road, walker, stroll, 0, [])).not.toHaveProperty("fight");
    road.contender = 1;
    expect(walkScene(road, walker, stroll, 0, [])).toHaveProperty("fight");
  });

  it("names one quest at a time: the day's work toward the main event, then the shuttle once the fight is made", () => {
    const road = atWeekFive();
    const home = 0;
    const quest = (): number =>
      questFor(road, home, { rode: false, sat: false }).at;
    expect(quest()).toBe(frontOf("park", 1));
    road.sparred = road.day;
    expect(quest()).toBe(frontOf("trail", 0));
    road.climbed = road.day;
    expect(quest()).toBe(frontOf("home", home));
    road.contender = 1;
    expect(quest()).toBe(frontOf("shuttle", 0));
  });

  it("opens the side quests one by one in the weeks before, each once, then the week's training at a gym not yet trained in", () => {
    const road = atWeekFive();
    road.contender = 0;
    road.week = 1;
    Object.assign(road, {
      battles: 0,
      bowl: 0,
      classes: 0,
      fought: 0,
      played: 0,
      walks: 0,
    });
    const quest = (rode = false): number =>
      questFor(road, 0, { rode, sat: road.streak > 0 }).at;
    const studio = frontOf("gym", 3);
    const bowl = frontOf("park", 2);
    // Practice first: the runway, a class, a battle (each at the Dance Studio), then a game at the Hover Park.
    expect(quest()).toBe(studio);
    road.walks = 1;
    road.classes = 1;
    expect(quest()).toBe(studio);
    road.fought = 1;
    expect(quest()).toBe(bowl);
    road.played = 1;
    expect(quest()).toBe(frontOf("gym", 0));
    road.gyms = 1;
    road.phase = phase.gym;
    expect(quest()).toBe(frontOf("gym", 1));
    road.phase = phase.story;
    road.week = 3;
    expect(quest()).toBe(frontOf("park", 1));
    road.practice = 1;
    expect(quest()).toBe(frontOf("trail", 0));
    road.climbed = 1;
    // The second battle and the second game from week two.
    expect(quest()).toBe(studio);
    road.battles = 3;
    expect(quest()).toBe(bowl);
    road.bowl = 3;
    expect(quest()).toBe(frontOf("park", 0));
    road.streak = 1;
    expect(quest()).toBe(frontOf("metro", 0));
    expect(quest(true)).toBe(studio);
    road.battles = 7;
    expect(quest(true)).toBe(bowl);
    road.bowl = 7;
    expect(quest(true)).toBe(frontOf("gym", 1));
    road.gyms = 15;
    expect(quest(true)).toBe(frontOf("gym", 2));
  });
});
