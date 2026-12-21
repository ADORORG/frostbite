import { describe, expect, it } from "vitest";

import {
  airHopsMost,
  blastCost,
  blastFar,
  blastFire,
  blastFull,
  blastLeast,
  blastNear,
  flightGain,
  full,
  hopTicks,
  hopsPerLevel,
  leapStep,
  rollsPerAirHop,
  runStep,
  slowFloor,
  visionGain,
  visionRest,
  visionTicks,
  walkStep,
} from "../src/rules/constants.ts";
import { burnables } from "../src/rules/fire.ts";
import { dragonRules } from "../src/rules/index.ts";
import { braziers, rooms, shrineGate } from "../src/rules/level.ts";
import { moveDragon, paceOf, unstick } from "../src/rules/move.ts";
import {
  airHopsOf,
  burstOf,
  flightOf,
  lockOn,
  visionFor,
} from "../src/rules/powers.ts";
import { has, startRun } from "../src/rules/state.ts";
import { advanceTo, stepTick } from "../src/rules/tick.ts";
import type { PlayState } from "../src/rules/types.ts";
import { solids, standable } from "../src/rules/world.ts";

// The dragon's powers and skills: the charged blast and what it locks on to, dragon vision slowing the world and turning a hop into a
// leap, flying longer and hopping in the air as it learns, slowing as it is hurt, and never being shut in by anything that closes on it.
const step = (
  state: PlayState,
  type: string,
  data: Record<string, number>,
): PlayState => {
  const stepped = dragonRules.step(state, { data, type });
  if (!stepped.ok) throw new Error(stepped.reason);
  return stepped.state;
};
const refusal = (
  state: PlayState,
  type: string,
  data: Record<string, number>,
): string => {
  const stepped = dragonRules.step(state, { data, type });
  return stepped.ok ? "" : stepped.reason;
};
// Standing south of the Crossing's first brazier, facing it (north).
const brazier = braziers[0] ?? { x: 0, z: 0 };
const facingBrazier = (): PlayState => ({
  ...startRun(2),
  facing: 0,
  x: brazier.x,
  z: brazier.z + 3_000,
});

describe("the charged blast", () => {
  it("charges while held, spending fire, and throws a bolt at what it locked on to", () => {
    const state = facingBrazier();
    expect(lockOn(state)).toMatchObject({ index: 0, kind: "burnable" });
    expect(lockOn({ ...state, facing: 8 })?.index).not.toBe(0);
    const charging = step(state, "blast", { on: 1, tick: 0 });
    expect(charging.charging).toBe(true);
    expect(refusal(charging, "blast", { on: 1, tick: 0 })).toMatch(/already/u);
    expect(step(charging, "fire", { on: 1, tick: 0 }).breathing).toBe(false);
    const charged = advanceTo(charging, blastFull + 10);
    expect(charged.charge).toBe(blastFull);
    expect(charged.fire).toBe(full - blastCost * blastFull);
    const thrown = step(charged, "blast", { on: 0, tick: blastFull + 10 });
    expect(thrown.bolt?.reach).toBe(blastFar);
    expect(thrown.blasts).toBe(1);
    const burst = advanceTo(thrown, blastFull + 30);
    expect(burst.bolt).toBeNull();
    expect(has(burst.lit, 0)).toBe(true);
    expect(burst.heat[0]).toBe(burnables[0]?.need);
  });

  it("needs fire to start, a little charge to throw, and with nothing locked flies straight ahead", () => {
    const state = facingBrazier();
    expect(
      refusal({ ...state, fire: blastFire - 1 }, "blast", { on: 1, tick: 0 }),
    ).toMatch(/fire/u);
    expect(refusal(state, "blast", { on: 0, tick: 0 })).toMatch(
      /not charging/u,
    );
    expect(
      refusal({ ...state, phase: "hatching" }, "blast", { on: 1, tick: 0 }),
    ).toMatch(/hatching/u);
    expect(refusal(state, "blast", { on: 2, tick: 0 })).toMatch(/on is/u);
    const short = step(step(state, "blast", { on: 1, tick: 0 }), "blast", {
      on: 0,
      tick: blastLeast - 2,
    });
    expect(short.bolt).toBeNull();
    expect(short.charging).toBe(false);
    const away = { ...state, facing: 8, x: 0, z: 6_000 };
    expect(lockOn(away)).toBeNull();
    const ahead = step(step(away, "blast", { on: 1, tick: 0 }), "blast", {
      on: 0,
      tick: 20,
    });
    expect(ahead.bolt?.z).toBeGreaterThan(away.z);
    expect(burstOf(0)).toBe(blastNear);
    expect(burstOf(blastFull * 2)).toBe(blastFar);
  });

  it("blows apart a falling rock it bursts on, and locks on to falling rocks", () => {
    const rock = { lands: 40, x: -30_000, z: -40_000 };
    const state: PlayState = {
      ...startRun(3),
      facing: 12,
      phase: "escape",
      rocks: [rock],
      x: -27_000,
      z: -40_000,
    };
    expect(lockOn(state)).toMatchObject({ kind: "rock" });
    const thrown = step(
      advanceTo(step(state, "blast", { on: 1, tick: 0 }), 10),
      "blast",
      { on: 0, tick: 10 },
    );
    const after = advanceTo({ ...thrown, nextRock: 9_999 }, 25);
    expect(after.rocks).toHaveLength(0);
  });
});

describe("dragon vision", () => {
  it("runs the world at half speed, then rests, lasting longer each time", () => {
    const state = startRun(1);
    const seeing = step(state, "vision", { tick: 0 });
    expect(seeing.vision).toBe(visionTicks);
    expect(refusal(seeing, "vision", { tick: 1 })).toMatch(/resting/u);
    const later = advanceTo(seeing, 40);
    expect(later.world).toBe(20);
    const done = advanceTo(seeing, visionTicks + 1);
    expect(done.vision).toBe(0);
    expect(done.visionRest).toBe(visionRest - 1);
    expect(visionFor({ ...state, visions: 2 })).toBe(
      visionTicks + 2 * visionGain,
    );
    expect(
      refusal({ ...state, phase: "hatching" }, "vision", { tick: 0 }),
    ).toMatch(/hatching/u);
    expect(advanceTo(state, 30).world).toBe(30);
  });

  it("turns a hop into a long leap the way the dragon is steered", () => {
    const state: PlayState = { ...startRun(1), way: 0 };
    const leaping = step(step(state, "vision", { tick: 0 }), "hop", {
      tick: 0,
    });
    expect(leaping.leaping).toBe(true);
    const flown = stepTick(leaping);
    expect(state.z - flown.z).toBe(leapStep);
    expect(advanceTo(leaping, hopTicks + 2).leaping).toBe(false);
  });
});

describe("skills and pace", () => {
  it("fly longer with every ten hops, and hop in the air with every eight rolls", () => {
    const state = startRun(1);
    expect(flightOf(state)).toBe(hopTicks);
    expect(flightOf({ ...state, hops: hopsPerLevel * 2 })).toBe(
      hopTicks + 2 * flightGain,
    );
    expect(airHopsOf({ ...state, rolls: rollsPerAirHop * 9 })).toBe(
      airHopsMost,
    );
    const learnt = { ...state, rolls: rollsPerAirHop };
    const up = step(learnt, "hop", { tick: 0 });
    const again = step(up, "hop", { tick: 3 });
    expect(again.airHops).toBe(1);
    expect(refusal(again, "hop", { tick: 4 })).toMatch(/no hop left/u);
    expect(advanceTo(again, 60).airHops).toBe(0);
  });

  it("slows as it is hurt, walking and running", () => {
    expect(paceOf(full)).toBe(full);
    expect(paceOf(0)).toBe(slowFloor);
    expect(paceOf(-5)).toBe(slowFloor);
    const state: PlayState = { ...startRun(1), way: 0 };
    expect(state.z - moveDragon(state).z).toBe(walkStep);
    const hurt = moveDragon({ ...state, health: 0 });
    expect(state.z - hurt.z).toBe(Math.trunc((walkStep * slowFloor) / full));
    const running = moveDragon({ ...state, health: 500, running: true });
    expect(state.z - running.z).toBe(
      Math.trunc((runStep * paceOf(500)) / full),
    );
  });

  it("is never shut in: whatever closes where it stands, it is put where it can stand", () => {
    const state = startRun(1);
    expect(unstick(state)).toBe(state);
    const inGate: PlayState = {
      ...state,
      phase: "escape",
      x: 0,
      z: Math.trunc((shrineGate.z0 + shrineGate.z1) / 2),
    };
    const freed = unstick(inGate);
    expect(standable(freed, solids(freed))).toBe(true);
    expect(Math.abs(freed.z - inGate.z)).toBeLessThan(1_200);
    const nowhere: PlayState = { ...state, x: rooms.outside.x0 - 50_000, z: 0 };
    expect(unstick(nowhere)).toEqual(nowhere);
  });
});
