import { type Group, type Object3D, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { type HeroId, heroIds } from "../src/rules/constants.ts";
import { things } from "../src/rules/things.ts";
import type { NewsKind, PlayState } from "../src/rules/types.ts";
import type { Acting } from "../src/view/acting.ts";
import { intentOf } from "../src/view/attention.ts";
import { changesAt, createDressing, outfits } from "../src/view/dressing.ts";
import { buildFamily, type Family } from "../src/view/family.ts";
import {
  eating,
  mealLasts,
  type Snack,
  ways,
} from "../src/view/table/eating.ts";
import { createMeals } from "../src/view/table/meals.ts";
import { glowing } from "../src/view/palette.ts";
import { propFor } from "../src/view/world/props.ts";
import { doorsOf, peeringOf, room } from "../src/view/world/swinging.ts";
import { timelineOf } from "./support/timeline.ts";

let calm: PlayState;
let family: Family;
beforeAll(() => {
  const first = timelineOf("kai", 45)[60];
  if (first === undefined) throw new Error("no run");
  calm = { ...first, moment: null, moving: -1, news: null, party: ["ali"] };
  family = buildFamily(0, 0.05);
}, 60_000);

const indexOf = (id: string): number =>
  things.findIndex((thing) => thing.id === id);
// The run a moment after one of the things was turned on (or off).
let tick = 9_000;
function touched(id: string, on = true, kind: NewsKind = "thing"): PlayState {
  tick += 1_000;
  const index = indexOf(id);
  return {
    ...calm,
    news: { detail: String(index), kind, tick },
    thingsOn: calm.thingsOn.map((was, at) => (at === index ? on : was)),
    tick,
  };
}
const snacks = Object.keys(ways) as Snack[];

describe("the fridge and the wardrobe", () => {
  const made = (id: string) =>
    propFor(id, {
      accent: glowing("#ffffff"),
      body: glowing("#ffffff"),
      size: id === "fridge" ? [0.9, 2, 0.7] : [1.6, 2.1, 0.6],
      tone: { value: 1 },
    });
  const named = (parts: readonly Object3D[], name: string): Object3D[] => {
    const found: Object3D[] = [];
    for (const part of parts)
      part.traverse((one) => {
        if (one.name === name) found.push(one);
      });
    return found;
  };

  it.each([
    ["fridge", "fridge-food"],
    ["wardrobe", "wardrobe-hung"],
  ])("opens the %s on what is in it, and shuts on it", (id, inside) => {
    const prop = made(id);
    const [full] = named(prop.parts, inside);
    prop.opens?.(0, 0, []);
    expect(full?.visible).toBe(false);
    prop.opens?.(1, 0, []);
    expect(full?.visible).toBe(true);
    expect((full as Group | undefined)?.children.length).toBeGreaterThan(1);
  });

  it("stops a door at whoever stands in its way, and not at those who do not", () => {
    const free = room(0.45, [], 0);
    expect(room(0.45, [{ along: 0.3, out: 0.3 }], 0)).toBeLessThan(1);
    expect(room(0.45, [{ along: 0.3, out: 1.2 }], 0)).toBe(free);
    expect(room(0.45, [{ along: 0.3, out: -0.6 }], 0)).toBe(free);
    // One it has gone by already does not pull it back.
    expect(room(0.45, [{ along: 0.3, out: 0.3 }], 1.9)).toBe(free);
  });

  it("shows what is in it for a moment, and keeps the found clear of its doors", () => {
    const open = touched("wardrobe");
    expect(peeringOf(open)).not.toBeNull();
    expect(intentOf(open)).toBe("peer");
    expect(doorsOf(open)).toHaveLength(2);
    expect(peeringOf({ ...open, tick: open.tick + 200 })).toBeNull();
    expect(peeringOf({ ...open, moving: 3 })).toBeNull();
    expect(peeringOf(touched("wardrobe", false))).toBeNull();
    expect(peeringOf(touched("clock"))).toBeNull();
    expect(doorsOf(calm)).toHaveLength(0);
  });
});

describe("eating and drinking", () => {
  const one = (hero: HeroId) => family.characters[hero];
  function pose(hero: HeroId, acting: Acting | null): void {
    const person = one(hero);
    person.place(0, 0, 0);
    for (let k = 0; k < 30; k += 1) {
      person.update({
        dt: 0.05,
        expression: "calm",
        ground: () => 0,
        lookAt: new Vector3(0, 1.4, 5),
        pose: acting?.pose ?? null,
        poseArms: true,
        speed: 0,
        time: k * 0.05,
        turn: 0,
      });
      acting?.after?.(person);
    }
    person.eat(acting?.holds ?? null, acting?.mouth);
  }

  it.each(snacks)("brings the %s to everyone's lips, bite by bite", (what) => {
    const meal = { drink: null, from: new Vector3(0.1, 1, 0.7), what };
    expect(eating(meal, -1)).toBeNull();
    expect(eating(meal, mealLasts(what) + 0.1)).toBeNull();
    let left = 1;
    for (let since = 0.6; since < mealLasts(what); since += 0.2) {
      const now = eating(meal, since)?.holds?.left ?? 0;
      expect(now).toBeLessThanOrEqual(left + 1e-9);
      left = now;
    }
    expect(left).toBeLessThan(0.05);
    // At the first bite the thing is at the mouth, whoever's it is.
    const bite = eating(meal, 1.3 + (what === "drink" ? 1.1 : 0.6));
    for (const hero of heroIds) {
      pose(hero, bite);
      const lips = one(hero).lips();
      expect(lips.ahead.z).toBeGreaterThan(0.7);
      const hand = one(hero).hand("R").distanceTo(lips.at);
      expect(hand, hero).toBeLessThan(one(hero).height * 0.21);
      pose(hero, null);
      expect(one(hero).hand("R").distanceTo(lips.at)).toBeGreaterThan(hand);
    }
  });

  it("gives everyone there something once the fridge is opened, and is heard", () => {
    const meals = createMeals();
    expect(meals.update(calm, 0.1, true)).toBe(false);
    const open = touched("fridge");
    expect(meals.update(open, 0.1, true)).toBe(true);
    const heard: string[] = [];
    const had = new Set<string>();
    for (let k = 0; k < 160; k += 1) {
      meals.update(open, 0.1, true);
      heard.push(...meals.sounds());
      for (const [place, hero] of heroIds.entries()) {
        const what = meals.of(hero, place)?.holds?.what;
        if (what !== undefined) had.add(`${hero} ${what}`);
      }
    }
    expect([...had].map((each) => each.split(" ")[0]).sort()).toEqual(
      [...heroIds].sort(),
    );
    expect(heard.length).toBeGreaterThan(2);
    expect(meals.of("kai", 0)).toBeNull();
  });

  it("has toast and pancakes too, and stops when something else begins", () => {
    const meals = createMeals();
    const popped = touched("toaster");
    meals.update(popped, 0.1, true);
    for (let k = 0; k < 40; k += 1) meals.update(popped, 0.1, true);
    expect(meals.sounds()).toContain("munch");
    expect(meals.turned(0)).toBe(true);
    expect(meals.update(popped, 0.1, false)).toBe(false);
    expect(meals.turned(0)).toBe(false);
    const made = touched("stove", true, "pancakes");
    // There is a cheer first.
    expect(meals.update(made, 0.1, true)).toBe(false);
    for (let k = 0; k < 40; k += 1) meals.update(made, 0.1, true);
    expect(meals.of("zora", 1)?.holds?.what).toBe("pancake");
    // A thing switched off, or with nothing in it, feeds nobody.
    const other = createMeals();
    expect(other.update(touched("juice", false), 0.1, true)).toBe(false);
    expect(other.update(touched("clock"), 0.1, true)).toBe(false);
  });
});

describe("dressing up", () => {
  it("changes what everyone wears each time the wardrobe is opened, and comes round again", () => {
    const dressing = createDressing();
    expect(dressing.of("ali", true)).toBeNull();
    for (let time = 1; time <= outfits; time += 1) {
      const open = touched("wardrobe");
      dressing.update(open, 0.1, true);
      expect(dressing.of("heerah", true)?.pose).not.toBeNull();
      expect(dressing.of("kai", false)).toBeNull();
      for (let k = 0; k < changesAt * 10 + 2; k += 1)
        dressing.update(open, 0.1, true);
      expect(dressing.worn).toBe(time % outfits);
      expect(dressing.turned()).toBe(true);
      for (const hero of heroIds)
        expect(dressing.of(hero, false)?.moving).toBeDefined();
      for (let k = 0; k < 60; k += 1) dressing.update(open, 0.1, true);
      expect(dressing.of("ali", true)).toBeNull();
    }
    // Called away, nobody is changed.
    const open = touched("wardrobe");
    dressing.update(open, 0.1, true);
    dressing.update(open, 0.1, false);
    dressing.update(open, 9, true);
    expect(dressing.worn).toBe(0);
  });
});
