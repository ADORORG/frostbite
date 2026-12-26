import type { RunInput } from "@frostbite/game-sdk/run-record";
import { describe, expect, it } from "vitest";

import {
  full,
  hopCost,
  hopTicks,
  maxTicks,
  rollCost,
  rollTicks,
} from "../src/rules/constants.ts";
import { dragonRules } from "../src/rules/index.ts";
import { spawn } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";

// The rules as a state machine: what they accept, what they refuse and why, and that a run is the same every time it is replayed.
const input = (type: string, data: Record<string, number>): RunInput => ({
  data,
  type,
});
const begun = (): PlayState => {
  const started = dragonRules.init(5, {});
  if (!started.ok) throw new Error(started.reason);
  return started.state;
};
const step = (
  state: PlayState,
  type: string,
  data: Record<string, number>,
): PlayState => {
  const stepped = dragonRules.step(state, input(type, data));
  if (!stepped.ok) throw new Error(stepped.reason);
  return stepped.state;
};
const refusal = (
  state: PlayState,
  type: string,
  data: Record<string, unknown>,
): string => {
  const stepped = dragonRules.step(state, {
    data: data as RunInput["data"],
    type,
  });
  return stepped.ok ? "accepted" : stepped.reason;
};

describe("a new run", () => {
  it("starts the dragon in the Beam Hall's beam, whole and rested, with one potion", () => {
    const state = begun();
    expect(state).toMatchObject({
      facing: 0,
      fire: full,
      health: full,
      phase: "explore",
      potions: 1,
      stamina: full,
      tick: 0,
      way: -1,
    });
    expect([state.x, state.z]).toEqual([spawn.x, spawn.z]);
    expect(dragonRules.score?.(state)).toBeNull();
    expect(dragonRules.earned(state)).toEqual([]);
  });

  it("takes no settings", () => {
    expect(dragonRules.init(1, { level: 2 })).toMatchObject({ ok: false });
    expect(dragonRules.init(1, {}).ok).toBe(true);
  });
});

describe("the inputs", () => {
  it("walk one of sixteen ways, or stand", () => {
    const state = step(begun(), "move", { tick: 0, way: 4 });
    expect(state.way).toBe(4);
    const later = step(state, "move", { tick: 10, way: -1 });
    expect(later.tick).toBe(10);
    expect(later.x).toBeGreaterThan(spawn.x);
    expect(refusal(begun(), "move", { tick: 0, way: 16 })).toMatch(/way/u);
    expect(refusal(begun(), "move", { tick: 0, way: 1.5 })).toMatch(/way/u);
    expect(refusal(begun(), "move", { tick: 0, way: "north" })).toMatch(/way/u);
  });

  it("run, breathe fire and stop, with an on of 0 or 1", () => {
    expect(step(begun(), "run", { on: 1, tick: 0 }).running).toBe(true);
    expect(step(begun(), "fire", { on: 1, tick: 0 }).breathing).toBe(true);
    expect(refusal(begun(), "run", { on: 2, tick: 0 })).toMatch(/on is/u);
    expect(refusal(begun(), "fire", { on: -1, tick: 0 })).toMatch(/on is/u);
  });

  it("roll the way steered (or faced) when rested enough, and not again until it is over", () => {
    const steered = step(step(begun(), "move", { tick: 0, way: 6 }), "roll", {
      tick: 1,
    });
    expect(steered).toMatchObject({
      facing: 6,
      rolling: rollTicks,
      stamina: full - rollCost,
    });
    expect(refusal(steered, "roll", { tick: 2 })).toMatch(/not ready/u);
    const faced = step(begun(), "roll", { tick: 0 });
    expect(faced.facing).toBe(0);
    const tired = { ...begun(), stamina: rollCost - 1 };
    expect(refusal(tired, "roll", { tick: 0 })).toMatch(/too tired/u);
  });

  it("hop on the wings, and once more in the air until it has learnt more", () => {
    const hopped = step(begun(), "hop", { tick: 0 });
    expect(hopped).toMatchObject({
      airborne: hopTicks,
      stamina: full - hopCost,
    });
    const again = step(hopped, "hop", { tick: 1 });
    expect(refusal(again, "hop", { tick: 2 })).toMatch(
      /no hop left in the air/u,
    );
    expect(
      refusal({ ...begun(), stamina: hopCost - 1 }, "hop", { tick: 0 }),
    ).toMatch(/too tired/u);
    expect(refusal({ ...begun(), rolling: 3 }, "hop", { tick: 0 })).toMatch(
      /not on the ground/u,
    );
  });

  it("reach only for what is near, and drink only a potion it has when hurt", () => {
    expect(refusal(begun(), "act", { tick: 0 })).toMatch(/nothing to reach/u);
    expect(refusal(begun(), "drink", { tick: 0 })).toMatch(/full|potion/u);
    const hurt = { ...begun(), health: 300 };
    const drunk = step(hurt, "drink", { tick: 0 });
    expect(drunk).toMatchObject({ drunk: 1, health: 700, potions: 0 });
    expect(refusal({ ...hurt, potions: 0 }, "drink", { tick: 0 })).toMatch(
      /potion/u,
    );
  });

  it("refuse anything while the eggs hatch, and inputs of no kind", () => {
    const hatching: PlayState = { ...begun(), hatchAt: 0, phase: "hatching" };
    expect(refusal(hatching, "move", { tick: 0, way: 2 })).toMatch(/hatching/u);
    expect(refusal(hatching, "roll", { tick: 0 })).toMatch(/hatching/u);
    expect(refusal(hatching, "hop", { tick: 0 })).toMatch(/hatching/u);
    expect(step(hatching, "fire", { on: 1, tick: 0 }).breathing).toBe(false);
    expect(refusal(begun(), "dance", { tick: 0 })).toMatch(/no such input/u);
    expect(refusal(begun(), "move", { tick: -1, way: 0 })).not.toBe("accepted");
    expect(refusal(begun(), "move", { tick: 0, way: 0, extra: 1 })).not.toBe(
      "accepted",
    );
  });

  it("end the run where the player leaves it, and refuse anything after", () => {
    const left = step(begun(), "end", { tick: 30 });
    expect(left).toMatchObject({ cause: "left", ended: true, tick: 30 });
    expect(dragonRules.score?.(left)).toBe(0);
    expect(refusal(left, "move", { tick: 31, way: 0 })).toMatch(/ended/u);
    expect(refusal(begun(), "end", { tick: maxTicks + 1 })).not.toBe(
      "accepted",
    );
  });

  it("mark the spot where a run ended by itself on that tick, but not after it", () => {
    const fading: PlayState = { ...begun(), health: 0 };
    const marked = step(fading, "end", { tick: 1 });
    expect(marked).toMatchObject({ cause: "fainted", ended: true, tick: 1 });
    expect(refusal(fading, "end", { tick: 5 })).toMatch(/ended/u);
    expect(refusal(fading, "move", { tick: 1, way: 0 })).toMatch(/ended/u);
  });
});

describe("the clock", () => {
  it("runs out after twelve minutes", () => {
    const late = step(begun(), "end", { tick: maxTicks });
    expect(late).toMatchObject({ cause: "time", ended: true });
  });

  it("plays the same run the same way every time", () => {
    const play = (): PlayState => {
      let state = begun();
      state = step(state, "move", { tick: 0, way: 0 });
      state = step(state, "run", { on: 1, tick: 10 });
      state = step(state, "fire", { on: 1, tick: 40 });
      state = step(state, "move", { tick: 80, way: 12 });
      return step(state, "end", { tick: 200 });
    };
    expect(play()).toEqual(play());
    expect(startRun(9)).toEqual(startRun(9));
    expect(startRun(9).rng).not.toBe(startRun(10).rng);
  });
});
