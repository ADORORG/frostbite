import { describe, expect, it } from "vitest";

import { secondNews as lairNewsOf } from "../src/page/second-news.ts";
import { countsOf, honorOf, purseOf } from "../src/page/tally.ts";
import { secondNudge, secondly } from "../src/page/talk/second.ts";
import { pointedAt, secondQuest } from "../src/page/second-quest.ts";
import { mayRise } from "../src/rules/lair.ts";
import {
  babiesMoment,
  bossMoment,
  momentTicks,
  stonesMoment,
} from "../src/rules/moments.ts";
import {
  allPumps,
  lifts,
  rocket,
  sockets,
  stoneFloor,
  stoneStarts,
} from "../src/rules/places.ts";
import { scoreOf } from "../src/rules/score.ts";
import { has } from "../src/rules/state.ts";
import {
  allStones,
  floorCleared,
  pickPattern,
  settles,
  stoneRadius,
  stonesTick,
} from "../src/rules/stones.ts";
import { stepTick } from "../src/rules/tick.ts";
import type { Guard, Lair, PlayState, Stones } from "../src/rules/types.ts";
import type { BotHands } from "./support/bot.ts";
import { acted, inLair, lairOf, standing } from "./support/second-states.ts";
import { pushStones } from "./support/stone-bot.ts";

// The coloured stones of the loading floor: when they come up, how they are pushed, that they can never be got stuck, and what is in them.
const up: Stones = { at: stoneStarts, born: -1, pattern: [2, 0, 1], set: 0 };
const cleared = (
  more: Partial<Lair> = {},
  rest: Partial<PlayState> = {},
): PlayState =>
  inLair(
    2,
    { guards: [], pumps: allPumps, stones: up, ...more },
    { ...standing({ x: 9_000, z: -209_000 }), ...rest },
  );
const stonesOf = (state: PlayState): Stones => {
  const { stones } = lairOf(state);
  if (stones === null) throw new Error("no stones");
  return stones;
};
const guard = (kind: Guard["kind"], gone = -1): Guard => {
  const [one] = inLair(1, {}).lair?.guards ?? [];
  return {
    ...(one ?? { gone: -1, kind, x: 0, z: 0 }),
    gone,
    kind,
  } as Guard;
};
// The bot's hands on a bare state, tick by tick.
function handsOn(from: PlayState): { hands: BotHands; tick: () => PlayState } {
  let state = from;
  return {
    hands: {
      blast: () => undefined,
      fire: () => undefined,
      fly: () => undefined,
      run: () => undefined,
      send: () => false,
      state: () => state,
      way: (way) => {
        state = { ...state, facing: way < 0 ? state.facing : way, way };
      },
    },
    tick: () => (state = stepTick({ ...state, health: 900 })),
  };
}
function solve(from: PlayState, most = 4_000): PlayState {
  const { hands, tick } = handsOn(from);
  for (let k = 0; k < most; k += 1) {
    const state = hands.state();
    if (stonesOf(state).born >= 0) return state;
    pushStones(hands, state, stonesOf(state));
    tick();
  }
  throw new Error(`not solved: ${JSON.stringify(stonesOf(hands.state()))}`);
}

describe("the coloured stones", () => {
  it("come up once every guard is freed and every pump stopped, and not before", () => {
    const with_ = (guards: readonly Guard[], pumps: number): Lair =>
      lairOf(cleared({ guards, pumps, stones: null }));
    expect(floorCleared(with_([], 0b011))).toBe(false);
    expect(floorCleared(with_([guard("ghost")], allPumps))).toBe(false);
    // Bananas do not count: they run for it.
    expect(floorCleared(with_([guard("banana")], allPumps))).toBe(true);
    const busy = cleared({ guards: [guard("ghost")], stones: null });
    expect(stonesTick(busy)).toBe(busy);
    const before = cleared({
      guards: [guard("banana"), guard("ghost", 40)],
      stones: null,
    });
    const after = stonesTick(before);
    expect(after).toMatchObject({ moment: stonesMoment, momentAt: after.tick });
    expect(stonesOf(after)).toMatchObject({ at: stoneStarts, set: 0 });
    expect(lairOf(after).guards).toHaveLength(1);
    expect(mayRise(lairOf(after))).toBe(false);
    // Nothing stirs while that is shown.
    expect(stonesTick(after)).toBe(after);
  });

  it("want an order the run decides, never the one they come up in", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 80; seed += 1) {
      const pattern = pickPattern(seed * 7_919);
      expect([...pattern].sort()).toEqual([0, 1, 2]);
      seen.add(pattern.join(""));
    }
    expect(seen.has("012")).toBe(false);
    expect(seen.size).toBe(5);
    expect(pickPattern(12)).toEqual(pickPattern(12));
  });

  it("go the way they are pushed, and the dragon does not go through them", () => {
    const [first] = stoneStarts;
    if (first === undefined) throw new Error("no stone");
    let state = cleared(
      {},
      { facing: 8, way: 8, x: first.x, z: first.z - 1_000 },
    );
    for (let k = 0; k < 30; k += 1) {
      state = stepTick(state);
      const [stone] = stonesOf(state).at;
      const off = Math.hypot(
        (stone?.x ?? 0) - state.x,
        (stone?.z ?? 0) - state.z,
      );
      expect(off).toBeGreaterThan(stoneRadius);
    }
    const [now] = stonesOf(state).at;
    expect(now?.z ?? 0).toBeGreaterThan(first.z + 1_200);
    expect(Math.abs((now?.x ?? 0) - first.x)).toBeLessThan(40);
    // A dragon in the air goes over them.
    const over = cleared({}, { airborne: 5, ...standing(first) });
    expect(stonesTick(over)).toBe(over);
    // And one that lands in the middle of one is put out of it.
    let inside_ = cleared({}, standing(first));
    for (let k = 0; k < 12; k += 1) inside_ = stonesTick(inside_);
    const [moved] = stonesOf(inside_).at;
    expect(
      Math.hypot((moved?.x ?? 0) - inside_.x, (moved?.z ?? 0) - inside_.z),
    ).toBeGreaterThan(stoneRadius);
  });

  it("settle on the shape that matches, and stay", () => {
    const home = sockets[0] ?? rocket;
    const near = { x: home.x, z: home.z - settles - 60 };
    const push = (stone: number): PlayState => {
      const at = stoneStarts.map((one, k) => (k === stone ? near : one));
      let state = cleared(
        { stones: { ...up, at } },
        { facing: 8, way: 8, x: near.x, z: near.z - 890 },
      );
      for (let k = 0; k < 8; k += 1) state = stepTick(state);
      return state;
    };
    const right = push(2);
    expect(stonesOf(right)).toMatchObject({ born: -1, set: 0b100 });
    expect(stonesOf(right).at[2]).toEqual(home);
    // Shoved again, it does not budge.
    let shoved = right;
    for (let k = 0; k < 20; k += 1) shoved = stepTick(shoved);
    expect(stonesOf(shoved).at[2]).toEqual(home);
    expect(scoreOf(right) - scoreOf(cleared())).toBeGreaterThanOrEqual(250);
    // The wrong one goes on over it.
    const wrong = push(0);
    expect(stonesOf(wrong).set).toBe(0);
    expect(stonesOf(wrong).at[0]).not.toEqual(home);
  });

  it("can be got home from wherever they are left", () => {
    // Every corner of the floor, along its sides, up against each other.
    const { x0, x1, z0, z1 } = stoneFloor;
    // (By the rocket's rail they are kept further out.)
    const corners = [
      { x: 5_480, z: z0 },
      { x: x1, z: z0 },
      { x: x0, z: z1 },
      { x: x1, z: z1 },
      { x: x0, z: -209_520 },
    ];
    for (let turn = 0; turn < corners.length; turn += 1)
      for (const pattern of [
        [1, 2, 0],
        [2, 1, 0],
      ]) {
        const at = [0, 1, 2].map(
          (k) => corners[(k + turn) % corners.length] ?? rocket,
        );
        const done = solve(cleared({ stones: { ...up, at, pattern } }));
        expect(done.moment).toBe(babiesMoment);
      }
    const huddled = [0, 1, 2].map((k) => ({
      x: x1 - 1_250 * k,
      z: z1 - 10 * k,
    }));
    expect(
      stonesOf(solve(cleared({ stones: { ...up, at: huddled } }))).set,
    ).toBe(allStones);
  }, 90_000);

  it("hatch when all three are home, give the lift its power, and stay hatched above", () => {
    const born = solve(cleared());
    expect(stonesOf(born)).toMatchObject({ born: born.tick, set: allStones });
    // It stands back to see, facing them.
    expect(born.facing).toBe(8);
    expect(mayRise(lairOf(born))).toBe(true);
    const later = {
      ...born,
      tick: born.tick + (momentTicks[babiesMoment] ?? 0) + 1,
    };
    // There is nothing left to push.
    expect(stonesTick(later)).toBe(later);
    const top = acted({ ...later, ...standing(lifts[1] ?? rocket) });
    expect(top).toMatchObject({ lair: { stage: 3 }, moment: bossMoment });
    expect(stonesOf(top).set).toBe(allStones);
  });
});

describe("what the page makes of them", () => {
  it("counts them in the tracker, and points at the nearest and then at where it goes", () => {
    const state = cleared({ stones: { ...up, set: 0b010 } });
    const steps = secondQuest(state)?.steps ?? [];
    expect(steps.some(({ text }) => text.includes("rocks"))).toBe(true);
    expect(steps.some(({ text }) => text.endsWith("(1/3)"))).toBe(true);
    const [first] = stoneStarts;
    if (first === undefined) throw new Error("no stone");
    const from = { ...state, x: first.x, z: first.z + 2_600 };
    expect(pointedAt(from)).toMatchObject({ word: "rock", x: first.x });
    expect(pointedAt({ ...from, z: first.z - 1_000 })).toMatchObject({
      word: "home",
      x: sockets[1]?.x,
    });
    const over = cleared({
      stones: { ...up, born: state.tick, set: allStones },
    });
    expect(pointedAt(over)?.word).toBe("lift");
  });

  it("says so when one fits, and what to do about the rest", () => {
    const none = cleared();
    const one = cleared({ stones: { ...up, set: 0b001 } });
    const two = cleared({ stones: { ...up, set: 0b011 } });
    expect(secondly(none, one)?.key).toBe("rock1");
    expect(secondly(one, two)?.key).toBe("rock2");
    expect(secondly(one, one)).toBeNull();
    expect(secondNudge(one)?.key).toBe("nudge:rocks");
    expect(secondNudge(cleared({ stones: null, pumps: 0 }))?.key).toBe(
      "nudge:pumps",
    );
    expect(lairNewsOf(none, one)).toContain("placed");
    expect(lairNewsOf(one, one)).not.toContain("placed");
  });

  it("is worth honor and $DUN", () => {
    const [none, all] = [
      countsOf(cleared()),
      countsOf(cleared({ stones: { ...up, set: allStones } })),
    ];
    expect(all.babies).toBe(3);
    expect(honorOf(all)).toBeGreaterThan(honorOf(none));
    expect(purseOf(all)).toBeGreaterThan(purseOf(none));
    expect(has(allStones, 2)).toBe(true);
  });
});
