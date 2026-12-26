import { describe, expect, it } from "vitest";

import {
  chaseDone,
  chaseTick,
  cruise,
  freshChase,
  kartHop,
  kartHopInput,
  nitro,
  pawsFree,
  restartChase,
  startChase,
  throttle,
} from "../src/rules/chase.ts";
import { dragonRules } from "../src/rules/index.ts";
import { crawl, fuelFull, hailWarning } from "../src/rules/on-road.ts";
import { startLair } from "../src/rules/quests.ts";
import {
  type Item,
  type Placed,
  roadEdge,
  roadLong,
  roadStart,
  roadX,
  type Weather,
} from "../src/rules/road.ts";
import { stepTick } from "../src/rules/tick.ts";
import type { Chase, PlayState } from "../src/rules/types.ts";
import { playBot } from "./support/bot.ts";
import { lairPlan } from "./support/plan.ts";
// The chase: the road each run is given, how the kart drives and what the weather does to that, everything it can run over, its diesel,
// and what happens when the dragon is knocked out of it.
const begun = startChase(startLair(3));
const driving: PlayState = { ...begun, hurt: 0, moment: 0 };
const kart = (more: Partial<Chase> = {}, state = driving): PlayState => {
  if (state.chase === null) throw new Error("no kart");
  return { ...state, chase: { ...state.chase, speed: cruise, ...more } };
};
const chaseOf = (state: PlayState): Chase => {
  if (state.chase === null) throw new Error("no kart");
  return state.chase;
};
const drive = (state: PlayState, ticks: number): PlayState => {
  let now = state;
  for (let t = 0; t < ticks; t += 1)
    now = chaseTick({ ...now, tick: now.tick + 1 });
  return now;
};
// A road with one thing on it, just ahead, in the kart's way.
const with_ = (kind: Item, more: Partial<Placed> = {}): Partial<Chase> => ({
  course: {
    items: [{ kind, s: 300, x: 0, ...more }],
    weathers: chaseOf(driving).course.weathers,
  },
  gone: [0],
});
const empty = (weather: Weather): Partial<Chase> => ({
  course: { items: [], weathers: Array.from({ length: 6 }, () => weather) },
  gone: [],
});

describe("the kart", () => {
  it("coughs up out of the dust, then goes by itself; pushed it goes faster, braked slower, and diesel burnt faster still", () => {
    expect(begun).toMatchObject({ phase: "chase", way: -1 });
    expect(chaseTick(begun)).toBe(begun);
    const speedOf = (more: Partial<PlayState>): number =>
      chaseOf(drive({ ...kart(empty("dry")), ...more }, 200)).speed;
    expect(speedOf({})).toBe(cruise);
    expect(speedOf({ way: 0 })).toBe(throttle);
    expect(speedOf({ way: 8 })).toBe(crawl);
    expect(speedOf({ running: true, way: 0 })).toBe(nitro - 90);
    const spent = (more: Partial<PlayState>): number =>
      chaseOf(kart()).fuel -
      chaseOf(drive({ ...kart(empty("dry")), ...more }, 60)).fuel;
    expect(spent({ running: true })).toBeGreaterThan(spent({ way: 0 }));
    expect(spent({ way: 0 })).toBeGreaterThan(spent({}));
    expect(spent({ way: 8 })).toBeLessThan(spent({}));
  });

  it("runs on diesel: with none it only coughs along, and holding run does nothing", () => {
    const dry = drive(
      { ...kart({ ...empty("dry"), fuel: 0 }), running: true },
      120,
    );
    expect(chaseOf(dry).speed).toBe(crawl + 90);
    expect(chaseOf(dry).fuel).toBe(0);
  });

  it("steers, is thrown sideways by a roll, and scrapes along the canyon's wall no further", () => {
    const right = drive({ ...kart(empty("dry")), way: 4 }, 12);
    expect(chaseOf(right).x).toBeGreaterThan(1_000);
    const rolled = drive({ ...kart(empty("dry")), rolling: 12, way: 4 }, 12);
    expect(chaseOf(rolled).x).toBeGreaterThan(chaseOf(right).x);
    const wall = drive({ ...kart(empty("dry")), way: 4 }, 120);
    expect(chaseOf(wall).x).toBeLessThanOrEqual(roadEdge);
    expect(chaseOf(wall).speed).toBeLessThan(cruise);
    expect(wall.x).toBe(roadX(chaseOf(wall).s) + chaseOf(wall).x);
    expect(wall.z).toBe(roadStart - chaseOf(wall).s);
  });

  it("answers the wheel less in snow and the wet than in the dust, and least on sleet, and snow slows it", () => {
    const turned = (weather: Weather): number =>
      chaseOf(drive({ ...kart(empty(weather)), way: 4 }, 10)).x;
    expect(turned("rain")).toBeLessThan(turned("dry"));
    expect(turned("sleet")).toBeLessThan(turned("rain"));
    expect(turned("snow")).toBeLessThan(turned("dry"));
    const pace = (weather: Weather): number =>
      chaseOf(drive(kart(empty(weather)), 200)).speed;
    expect(pace("snow")).toBeLessThan(pace("dry"));
  });

  it("hops, but not in the air or in a spin, and the paws on the wheel do nothing else", () => {
    const hopped = kartHopInput(driving);
    expect(hopped).toMatchObject({ ok: true, state: { airborne: kartHop } });
    expect(kartHopInput({ ...driving, airborne: 3 }).ok).toBe(false);
    expect(kartHopInput(kart({ spin: 4 })).ok).toBe(false);
    expect(pawsFree(driving, "fire")).toBe(true);
    expect(pawsFree(driving, "vision")).toBe(false);
    expect(pawsFree({ ...driving, phase: "explore" }, "vision")).toBe(true);
    for (const [type, data] of [
      ["vision", {}],
      ["super", {}],
      ["call", {}],
      ["blast", { on: 1 }],
      ["fly", { on: 1 }],
    ] as const)
      expect(
        dragonRules.step(driving, {
          data: { ...data, tick: driving.tick },
          type,
        }),
      ).toMatchObject({ ok: false, reason: "its paws are on the wheel" });
  });
});

describe("what lies on the road", () => {
  const over = (
    kind: Item,
    more: Partial<Chase> = {},
    state: Partial<PlayState> = {},
    item: Partial<Placed> = {},
  ): PlayState =>
    drive({ ...kart({ ...with_(kind, item), ...more }), ...state }, 1);

  it("helps: diesel, speed, coins, a shield, a heart, and whatever is in a box", () => {
    expect(chaseOf(over("diesel", { fuel: 10_000 })).fuel).toBeGreaterThan(
      40_000,
    );
    expect(chaseOf(over("diesel", { fuel: 99_000 })).fuel).toBe(fuelFull);
    expect(chaseOf(over("boost")).boost).toBe(45);
    expect(chaseOf(over("coin")).coins).toBe(1);
    expect(chaseOf(over("shield")).shield).toBe(210);
    expect(over("heart", {}, { health: 400 }).health).toBe(650);
    expect(chaseOf(over("box", {}, {}, { holds: "coin" })).coins).toBe(5);
    expect(chaseOf(over("box", {}, {}, { holds: "shield" })).shield).toBe(210);
    expect(chaseOf(over("box")).boost).toBe(45);
    expect(chaseOf(over("box", {}, {}, { holds: "banana" })).spin).toBe(30);
  });

  it("hinders: a banana spins it, a snare and a rock stop it, acid stings, and water and ice let go of the wheels", () => {
    expect(chaseOf(over("banana"))).toMatchObject({ spin: 30, spins: 1 });
    expect(over("snare").health).toBeLessThan(driving.health);
    expect(chaseOf(over("snare")).speed).toBe(crawl);
    expect(over("rock").health).toBeLessThan(over("acid").health);
    expect(chaseOf(over("puddle")).slip).toBe(26);
    expect(chaseOf(over("ice")).slip).toBe(52);
    // Behind a shield, a rock only slows it, and the rest do nothing.
    for (const kind of [
      "banana",
      "peeler",
      "snare",
      "acid",
      "puddle",
      "ice",
    ] as const) {
      const safe = over(kind, { shield: 50 });
      expect(safe.health).toBe(driving.health);
      expect(chaseOf(safe)).toMatchObject({ slip: 0, spin: 0 });
    }
    expect(chaseOf(over("rock", { shield: 50 })).speed).toBeLessThan(cruise);
  });

  it("is hopped over, is missed in another lane, and is met only once", () => {
    expect(chaseOf(over("banana", {}, { airborne: 5 })).spin).toBe(0);
    expect(chaseOf(over("coin", {}, { airborne: 5 })).coins).toBe(1);
    expect(chaseOf(over("banana", {}, {}, { x: 3_200 })).spin).toBe(0);
    const taken = over("coin");
    expect(chaseOf(taken).gone).toEqual([taken.tick]);
    expect(chaseOf(drive(taken, 3)).coins).toBe(1);
  });

  it("burns away in the dragon's fire, bananas, acid and ice, but not rocks", () => {
    const burn = (kind: Item): PlayState =>
      drive(
        { ...kart(with_(kind, { s: 9_000 })), breathing: true, fire: 900 },
        1,
      );
    for (const kind of ["banana", "acid", "ice"] as const) {
      const now = chaseOf(burn(kind));
      expect(now.burnt).toBe(1);
      expect(now.gone[0]).toBeLessThan(0);
    }
    expect(chaseOf(burn("rock")).burnt).toBe(0);
    expect(burn("rock").fire).toBeLessThan(900);
  });
});

describe("hail", () => {
  it("falls ahead where its shadows grew, and hurts a kart that drives into it, but not one behind a shield", () => {
    const stormy = { ...kart(empty("hail")), tick: 25 };
    const falling = drive(stormy, 1);
    expect(chaseOf(falling).hail).toHaveLength(1);
    const under = (more: Partial<Chase>): PlayState =>
      drive(
        kart({
          ...empty("hail"),
          hail: [{ lands: driving.tick + 1, x: 0, z: cruise }],
          ...more,
        }),
        1,
      );
    expect(under({}).health).toBeLessThan(driving.health);
    expect(under({ shield: 9 }).health).toBe(driving.health);
    expect(chaseOf(drive(falling, hailWarning + 2)).hail).toHaveLength(0);
  });
});

describe("the end of the road", () => {
  it("is the Lair; knocked out before it, the dragon starts again where that weather began", () => {
    const deep = kart({ fuel: 900, s: 600_000, spin: 9 });
    const back = restartChase({ ...deep, health: 0 });
    expect(back.health).toBe(1_000);
    expect(chaseOf(back)).toMatchObject({ s: 560_000, spin: 0 });
    expect(chaseOf(back).fuel).toBeGreaterThan(50_000);
    const afoot = { ...driving, chase: null };
    expect(restartChase(afoot)).toBe(afoot);
    expect(chaseDone(driving)).toBe(false);
    const there = kart({ s: roadLong });
    expect(chaseDone(there)).toBe(true);
    expect(stepTick(there)).toMatchObject({
      lair: { stage: 0 },
      phase: "lair",
    });
    expect(freshChase(4)).toEqual(freshChase(4));
  });

  it("is reached by a bot on every road it is given", () => {
    for (const seed of [1, 5]) {
      const run = playBot(lairPlan, seed, undefined, "lair");
      expect(run.state.cause).toBe("hatched");
      expect(run.earned).toContain("diesel-dragon");
    }
  });
});
