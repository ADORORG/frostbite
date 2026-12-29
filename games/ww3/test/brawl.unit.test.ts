import { describe, expect, it } from "vitest";

import { centres, mainRing, ringFloor } from "../src/rules/arena.ts";
import { body } from "../src/rules/constants.ts";
import { idOf } from "../src/rules/fighters.ts";
import { copyMatch, createMatch } from "../src/rules/match/create.ts";
import {
  blocked,
  brawlStep,
  brawlTick,
  inCircle,
  propHits,
  propsFor,
  venue,
} from "../src/rules/match/props.ts";
import { matchTo, stepMatch } from "../src/rules/match/tick.ts";
import {
  event,
  matchKind,
  mode,
  stip,
  type MatchState,
} from "../src/rules/match/types.ts";
import {
  brawlChoice,
  brawlPrize,
  brawledToday,
  challengerOf,
  venueOf,
} from "../src/rules/road/brawl.ts";
import { sleep } from "../src/rules/road/flow.ts";
import { practiceFirst } from "../src/rules/road/practice.ts";
import { choose, roadTo, startRoad } from "../src/rules/road/road.ts";
import { reason } from "../src/rules/road/shop.ts";
import { phase, type RoadState } from "../src/rules/road/types.ts";

// Brawls: a local squares up on the Undercity's platform or in the Mempool Arcade and the fight happens right there, with no ropes,
// only a ring of onlookers, and the place's things in the way: nobody walks through them, anyone thrown into one crashes (and three
// crashes break it). Once a day; a win pays Clout, experience and the crowd's $DUN.

const brawl = (where: number, seed = 5): MatchState =>
  createMatch(
    {
      entrants: [
        { cpu: false, fighter: idOf("freddy-frost"), level: 0, team: 0 },
        { cpu: true, fighter: idOf("maxi-max"), level: 2, team: 1 },
      ],
      kind: matchKind.singles,
      stip: stip.brawl,
      venue: where,
    },
    seed,
  );
const [cx, cz] = centres[mainRing] ?? [0, 0];

describe("a brawl's place", () => {
  it("sets out each place's things inside the onlookers' circle, clear of where the wrestlers start", () => {
    expect(propsFor(venue.ring)).toEqual([]);
    for (const where of [venue.subway, venue.arcade]) {
      const match = brawl(where);
      expect(match.venue).toBe(where);
      expect(match.props).toHaveLength(3);
      for (const prop of match.props) {
        expect(prop.hits).toBe(propHits);
        expect(inCircle(prop.x, prop.z)).toBe(true);
      }
      for (const w of match.wrestlers)
        expect(blocked(match, w.x, w.z)).toBe(false);
    }
    // Anywhere else it is the arena: no place, no things, and the fences as ever.
    const plain = createMatch(
      { entrants: [], kind: matchKind.singles, stip: stip.none, venue: 2 },
      1,
    );
    expect(plain.venue).toBe(0);
    expect(plain.props).toEqual([]);
    expect(plain.outage).toBe(0);
    expect(brawl(venue.subway).outage).toBeGreaterThan(1e9);
  });

  it("stops a step into a thing, slides along it, and keeps everyone inside the circle", () => {
    const match = brawl(venue.subway);
    const bench = match.props[0];
    if (bench === undefined) throw new Error("no bench");
    const front = bench.z + bench.hz + body + 50;
    // Straight at it: no further; at a slant: along it.
    expect(brawlStep(match, bench.x, front, bench.x, front - 200)).toEqual([
      bench.x,
      front,
    ]);
    expect(
      brawlStep(match, bench.x, front, bench.x + 100, front - 200),
    ).toEqual([bench.x + 100, front]);
    expect(brawlStep(match, cx, cz, cx + 60, cz)).toEqual([cx + 60, cz]);
    // Out past the onlookers: back where it was, or along the edge.
    const edge = cx + ringFloor;
    expect(brawlStep(match, edge, cz, edge + 100, cz)).toEqual([edge, cz]);
    const rim = cz + ringFloor - 100;
    expect(brawlStep(match, cx, rim, cx + 50, rim + 180)).toEqual([
      cx + 50,
      rim,
    ]);
    // A broken thing is only wreckage: walked over.
    bench.hits = 0;
    expect(brawlStep(match, bench.x, front, bench.x, front - 200)).toEqual([
      bench.x,
      front - 200,
    ]);
  });

  it("crashes anyone sent flying into a thing, floors them, and breaks it on the third", () => {
    const match = brawl(venue.arcade);
    const cabinet = match.props[0];
    const victim = match.wrestlers[1];
    if (cabinet === undefined || victim === undefined) throw new Error("set");
    for (let crash = 1; crash <= propHits; crash += 1) {
      match.tick += 30;
      match.events = [];
      Object.assign(victim, { mode: mode.whipped, x: cabinet.x, z: cabinet.z });
      const health = victim.health;
      brawlTick(match);
      expect(victim.mode).toBe(mode.down);
      expect(victim.health).toBeLessThan(health);
      expect(blocked(match, victim.x, victim.z)).toBe(false);
      expect(cabinet.hits).toBe(propHits - crash);
      expect(match.events).toContain(event.crash * 16 + 1);
    }
    expect(match.events).toContain(event.smash * 16);
    // Broken: nothing more to crash into.
    match.tick += 30;
    Object.assign(victim, { mode: mode.whipped, x: cabinet.x, z: cabinet.z });
    brawlTick(match);
    expect(victim.mode).toBe(mode.whipped);
  });

  it("only pushes someone out of a thing who walked or was shoved into it, and crashes once per throw", () => {
    const match = brawl(venue.subway);
    const bin = match.props[1];
    const you = match.wrestlers[0];
    if (bin === undefined || you === undefined) throw new Error("set");
    Object.assign(you, { mode: mode.idle, x: bin.x, z: bin.z });
    brawlTick(match);
    expect(you.mode).toBe(mode.idle);
    expect(bin.hits).toBe(propHits);
    expect(blocked(match, you.x, you.z)).toBe(false);
    // Flying in twice within the moment the first crash takes: one crash.
    match.tick = 100;
    Object.assign(you, { mode: mode.tossed, x: bin.x, z: bin.z });
    brawlTick(match);
    Object.assign(you, { mode: mode.tossed, x: bin.x, z: bin.z });
    match.tick += 5;
    brawlTick(match);
    expect(bin.hits).toBe(propHits - 1);
    // Diamond Hands take half, Flow State most of it.
    match.tick += 40;
    const health = you.health;
    Object.assign(you, { armour: 50, mode: mode.stagger, x: bin.x, z: bin.z });
    brawlTick(match);
    const armoured = health - you.health;
    match.tick += 40;
    const before = you.health;
    Object.assign(you, { flowing: 50, mode: mode.dive, x: bin.x, z: bin.z });
    brawlTick(match);
    expect(before - you.health).toBeLessThan(armoured);
    // Off the floor and out past the onlookers: shoved back to the circle's edge.
    Object.assign(you, { mode: mode.idle, x: cx + 9_000, z: cz });
    brawlTick(match);
    expect(inCircle(you.x, you.z)).toBe(true);
    // Not a brawl: nothing happens.
    const plain = copyMatch(match);
    plain.stip = stip.none;
    Object.assign(plain.wrestlers[0] ?? {}, { x: cx + 9_000 });
    brawlTick(plain);
    expect(plain.wrestlers[0]?.x).toBe(cx + 9_000);
  });

  it("is fought to a finish the same way every time, with the power-ups falling on its one floor", () => {
    const run = (): MatchState => {
      let match = brawl(venue.subway, 41);
      match = matchTo(match, 4_000);
      return match;
    };
    const first = run();
    expect(run()).toEqual(first);
    // Headlines one after another: whatever they drop lands on the main ring's floor, never in the other rings.
    let match = brawl(venue.arcade, 9);
    let dropped = 0;
    for (let headline = 0; headline < 40; headline += 1) {
      match.nextNews = match.tick + 1;
      match = stepMatch(match);
      for (const each of match.items) {
        expect(Math.abs(each.x - cx)).toBeLessThanOrEqual(1_500);
        expect(Math.abs(each.z - cz)).toBeLessThanOrEqual(1_500);
      }
      dropped = Math.max(dropped, match.items.length);
      for (const w of match.wrestlers) expect(inCircle(w.x, w.z)).toBe(true);
      // Even a halted chain leaves a brawl without fences.
      expect(match.outage).toBeGreaterThan(1e9);
    }
    expect(dropped).toBeGreaterThan(0);
  });
});

// On the street in week one, with the week's practice done.
const onTheRoad = (): RoadState => {
  const road = startRoad(9);
  expect(choose(road, idOf("freddy-frost"))).toBeNull();
  Object.assign(road, { classes: 1, fought: 1, walks: 1 });
  return road;
};
function brawlOut(road: RoadState): RoadState {
  let now = road;
  for (let tick = 0; tick < 40_000 && now.sparring; tick += 1)
    now = roadTo(now, now.tick + 1);
  return now;
}

describe("brawls on the Road", () => {
  it("picks who squares up in each place by the day, never the player themself", () => {
    const road = onTheRoad();
    expect(venueOf(brawlChoice.subway)).toBe(venue.subway);
    expect(venueOf(brawlChoice.arcade)).toBe(venue.arcade);
    expect(venueOf(0)).toBe(venue.ring);
    const subway = challengerOf(road, venue.subway);
    const arcade = challengerOf(road, venue.arcade);
    expect(subway).not.toBe(arcade);
    road.day += 1;
    expect(challengerOf(road, venue.subway)).not.toBe(subway);
    road.fighter = challengerOf(road, venue.arcade);
    expect(challengerOf(road, venue.arcade)).not.toBe(road.fighter);
    expect(challengerOf(road, venue.ring)).toBe(idOf("wagmi-wally"));
  });

  it("waits for the first week's practice, then fights right there, once a day", () => {
    const fresh = startRoad(9);
    expect(choose(fresh, idOf("freddy-frost"))).toBeNull();
    expect(choose(fresh, brawlChoice.subway)).toBe(practiceFirst);
    const road = onTheRoad();
    expect(choose(road, brawlChoice.subway)).toBeNull();
    expect(road.phase).toBe(phase.match);
    expect(road.brawling).toBe(venue.subway);
    expect(road.match?.stip).toBe(stip.brawl);
    expect(road.match?.venue).toBe(venue.subway);
    expect(road.match?.wrestlers[1]?.fighter).toBe(
      challengerOf(road, venue.subway),
    );
    expect(brawledToday(road)).toBe(true);
    const after = brawlOut(road);
    expect(after.phase).toBe(phase.story);
    expect(after.brawling).toBe(0);
    expect(choose(after, brawlChoice.arcade)).toContain("brawled today");
    expect(choose(after, sleep)).toBeNull();
    expect(brawledToday(after)).toBe(false);
  });

  it("pays a win in Clout, experience and the crowd's $DUN on the ledger; a loss in a little experience", () => {
    const road = onTheRoad();
    expect(choose(road, brawlChoice.arcade)).toBeNull();
    const won = structuredClone(road);
    const match = won.match;
    if (match === null) throw new Error("no match");
    Object.assign(match, { over: true, winner: 0 });
    Object.assign(match.wrestlers[1] ?? {}, { health: 0 });
    const before = { clout: won.clout, dun: won.dun, xp: won.xp };
    const done = roadTo(won, won.tick + 1);
    expect(done.clout).toBe(before.clout + brawlPrize.clout);
    expect(done.dun).toBe(before.dun + brawlPrize.dun);
    expect(done.xp).toBe(before.xp + brawlPrize.xp);
    expect(done.ledger.slice(-2)).toEqual([reason.brawl, brawlPrize.dun]);
    expect(done.brawls).toBe(1 << venue.arcade);
    const lost = structuredClone(road);
    Object.assign(lost.match ?? {}, { over: true, winner: 1 });
    const beaten = roadTo(lost, lost.tick + 1);
    expect(beaten.xp).toBe(road.xp + brawlPrize.lost);
    expect(beaten.clout).toBe(road.clout);
    expect(beaten.brawls).toBe(0);
  });
});
