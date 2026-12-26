import { Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { eggs, incubator } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import { loadDragon } from "../src/view/dragons/load.ts";
import { neutral } from "../src/view/beast/stance.ts";
import { createWeight, follow } from "../src/view/beast/weight.ts";
import { actionOf, lookTarget } from "../src/view/doing.ts";
import {
  bearing,
  createHero,
  type HeroView,
  wrap,
  yawOf,
} from "../src/view/hero.ts";
import { antic, anticTurn, butterflyAt } from "../src/view/beast/antics.ts";
import {
  createIdling,
  idleAfter,
  idleTurns,
  overNames,
} from "../src/view/idling.ts";
import { hex, mix, smooth } from "../src/view/paint.ts";

// The hero: the run's state turned into how the chosen dragon moves. Where it is and faces, what it is doing (from the run's timers and the
// view's own clocks), what it looks at, the idles it plays when left standing, and the weight it moves with: springs on what hangs and
// swings, a thump for each paw that lands, and its breath, deep at rest and quick after a run.
const quiet = { arrive: 9, charged: 99, fire: 1, hurt: 9, reach: 9 };
const live: HeroView = { arrive: 1, charged: 99, live: true, toward: 0 };

beforeAll(async () => {
  await loadDragon("tiger");
}, 60_000);

describe("the hero's helpers", () => {
  it("turns the rules' ways into yaws, and looks at what is near", () => {
    expect(yawOf(4)).toBeCloseTo(Math.PI / 2, 6);
    expect(Math.abs(wrap(Math.PI * 3))).toBeCloseTo(Math.PI, 6);
    expect(wrap(Math.PI * 2.5)).toBeCloseTo(Math.PI / 2, 6);
    expect(bearing(0, -1)).toBe(0);
    const egg = eggs[0] ?? { x: 0, z: 0 };
    expect(lookTarget({ ...startRun(1), x: egg.x + 2_000, z: egg.z })).toEqual(
      egg,
    );
    expect(lookTarget({ ...startRun(1), x: 900_000 })).toBeNull();
    expect(
      lookTarget({
        ...startRun(1),
        phase: "out",
        x: incubator.x + 3_000,
        z: incubator.z,
      }),
    ).toEqual(incubator);
  });

  it("knows what the dragon is doing from the run and its own clocks", () => {
    const state = startRun(1);
    expect(actionOf(state, 0, { ...quiet, arrive: 0.5 }).action).toBe("land");
    expect(actionOf(state, 0, { ...quiet, charged: 0.7 })).toEqual({
      action: "super",
      t: 0.5,
    });
    expect(actionOf({ ...state, rolling: 6 }, 0, quiet).action).toBe("roll");
    expect(actionOf({ ...state, airborne: 8 }, 0, quiet).action).toBe("hop");
    expect(
      actionOf({ ...state, cause: "hatched", ended: true }, 0, quiet).action,
    ).toBe("cheer");
    // Spent, it lies down and its eyes close; left the run any other way, it sits.
    const fainted = { ...state, cause: "fainted", ended: true } as const;
    expect(actionOf(fainted, 0, quiet)).toEqual({ action: "faint", t: 1 });
    expect(actionOf(fainted, 0, { ...quiet, fainted: 1.3 }).t).toBe(0.5);
    expect(
      actionOf({ ...state, cause: "left", ended: true }, 0, quiet).action,
    ).toBe("sit");
    expect(actionOf({ ...state, charging: true }, 0, quiet).action).toBe(
      "fire",
    );
    expect(actionOf(state, 0, { ...quiet, hurt: 0.2 }).action).toBe("hurt");
    expect(actionOf(state, 0, { ...quiet, fire: 0.5 }).action).toBe("fire");
    expect(actionOf(state, 0, { ...quiet, reach: 0.3 }).action).toBe("reach");
    expect(actionOf(state, 0, quiet).action).toBe("none");
  });

  it("paints colours from their hex and mixes them", () => {
    expect(hex("#ff0000")).toEqual([1, 0, 0]);
    expect(mix([0, 0, 0], [1, 1, 1], 0.5)).toEqual([0.5, 0.5, 0.5]);
    expect(smooth(0, 1, 2)).toBe(1);
    expect(smooth(1, 0, 2)).toBe(0);
  });
});

describe("the hero", () => {
  it("walks where the run says, eased between ticks, and breathes fire from its mouth", async () => {
    const hero = createHero(1);
    const before = startRun(1);
    expect(hero.rig()).toBeNull();
    const mouth = new Vector3();
    const way = new Vector3();
    hero.mouth(mouth, way);
    expect(mouth.y).toBeCloseTo(0.6, 6);
    await loadDragon("tiger");
    await Promise.resolve();
    expect(hero.rig()).not.toBeNull();
    const after = {
      ...before,
      breathing: true,
      lastHurt: 1,
      tick: 1,
      way: 0,
      z: before.z - 93,
    };
    hero.update(after, before, 0.5, 1 / 60, 0, live);
    hero.update({ ...after, eggs: 1 }, after, 1, 1 / 60, 0.1, live);
    expect(hero.at.z).toBeCloseTo(after.z / 1000, 6);
    hero.mouth(mouth, way);
    expect(way.length()).toBeCloseTo(1, 6);
    expect(mouth.y).toBeGreaterThan(0.4);
    hero.dispose();
  });

  it("left standing, plays its idles one after another, and stops one the moment it moves", async () => {
    const hero = createHero(0);
    await loadDragon("tiger");
    await Promise.resolve();
    const state = startRun(2);
    const seen = new Set<string>();
    let spun = false;
    for (let frame = 0; frame < 4_200; frame += 1) {
      hero.update(state, state, 1, 1 / 30, frame / 30, {
        ...live,
        toward: Math.sin(frame / 50) * 2,
      });
      const idle = hero.idle();
      if (idle !== null && idle.weight > 0.99) seen.add("Sit_Idle");
      if (idle?.over) seen.add(idle.over.name);
      if (idle?.antic) seen.add(idle.antic.name);
      if (idle?.antic?.name === "chase" && idle.antic.t > 0.4)
        spun ||= Math.abs(hero.group.rotation.y - (Math.PI - hero.yaw())) > 0.5;
    }
    // The loop, the four bigger official idles and the seven antics.
    expect(seen.size).toBe(12);
    expect(spun).toBe(true);
    expect(hero.group.position.y).toBeGreaterThan(0.05);
    expect(hero.still()).toBeGreaterThan(60);
    const moved = { ...state, tick: 1, way: 4, x: state.x + 200 };
    hero.update(moved, state, 1, 1 / 30, 121, live);
    expect(hero.idle()).toBeNull();
    expect(hero.speed()).toBeGreaterThan(0);
    hero.update(moved, moved, 1, 1 / 30, 122, { ...live, charged: 0.5 });
    hero.update(moved, moved, 1, 1 / 30, 123, { ...live, arrive: 0.3 });
    expect(hero.idle()).toBeNull();
    hero.dispose();
  });

  it("changes into the dragon and outfit the player chooses", async () => {
    const hero = createHero(0);
    await loadDragon("tiger");
    await Promise.resolve();
    const tiger = hero.rig();
    expect(tiger?.id).toBe("tiger");
    expect(tiger?.outfit?.id).toBe("street");
    hero.choose({ dragon: "tiger", outfit: "street" });
    expect(hero.rig()).toBe(tiger);
    hero.choose({ dragon: "lightning", outfit: "night" });
    expect(hero.choice()).toEqual({ dragon: "lightning", outfit: "night" });
    await loadDragon("lightning");
    await Promise.resolve();
    expect(hero.rig()?.id).toBe("lightning");
    expect(hero.rig()?.outfit?.id).toBe("night");
    hero.dispose();
  });
});

describe("the dragon's weight", () => {
  it("rides springs that settle where they are sent, starting where they are first put", () => {
    const spring = { started: false, v: 0, x: 0 };
    expect(follow(spring, 2, 100, 20, 1 / 60)).toBe(2);
    for (let i = 0; i < 240; i += 1) follow(spring, 0, 100, 20, 1 / 60);
    expect(Math.abs(spring.x)).toBeLessThan(0.001);
  });

  it("thumps down with each paw that lands, squashes landing a hop, and pitches as it speeds up and stops", () => {
    const weight = createWeight();
    const sinks: number[] = [];
    for (let frame = 0; frame < 30; frame += 1) {
      const stance = neutral();
      const lifted = frame % 10 < 5;
      for (const paw of stance.paws) paw.y = lifted ? 0.02 : 0;
      stance.lift = frame === 20 ? 0.1 : 0;
      weight.apply(stance, 2, 1 / 30);
      sinks.push(stance.sink);
    }
    expect(Math.max(...sinks)).toBeGreaterThan(0.002);
    const stopping = neutral();
    weight.apply(stopping, 0, 1 / 30);
    expect(stopping.flip).toBeGreaterThan(0);
    const still = neutral();
    weight.apply(still, 2, 0);
    expect(still.flip).toBe(0);
  });

  it("breathes slowly standing, and pants with its mouth open after a hard run", () => {
    const calm = createWeight();
    const tired = createWeight();
    for (let frame = 0; frame < 600; frame += 1)
      tired.apply(neutral(), 3.4, 1 / 30);
    const calmJaw: number[] = [];
    const tiredJaw: number[] = [];
    const breaths: number[] = [];
    for (let frame = 0; frame < 90; frame += 1) {
      const a = neutral();
      calm.apply(a, 0, 1 / 30);
      calmJaw.push(a.jaw);
      breaths.push(a.breath);
      const b = neutral();
      tired.apply(b, 0, 1 / 30);
      tiredJaw.push(b.jaw);
    }
    expect(Math.max(...breaths)).toBeGreaterThan(0.4);
    expect(Math.min(...breaths)).toBeLessThan(-0.4);
    expect(Math.max(...calmJaw)).toBe(0);
    expect(Math.max(...tiredJaw)).toBeGreaterThan(0.1);
  });
});

describe("the idling clock", () => {
  it("waits, sits into the loop, plays the bigger official idles and the dragon's antics over it in turn, and gets up the moment it moves", () => {
    const idling = createIdling();
    expect(idling.update(1, true)).toBeNull();
    const sitting = idling.update(1, true);
    expect(sitting?.over).toBeNull();
    expect(sitting?.antic).toBeNull();
    expect(sitting?.weight).toBeGreaterThan(0);
    expect(idling.now()).toEqual(sitting);
    const seen: string[] = [];
    let stoodUp = false;
    for (let i = 0; i < 4_000; i += 1) {
      const now = idling.update(0.05, true);
      const name = now?.over?.name ?? now?.antic?.name;
      if (name !== undefined && seen.at(-1) !== name) seen.push(name);
      if (now?.over) expect(now.over.weight).toBeLessThanOrEqual(1);
      if (now?.antic && now.antic.weight > 0.99 && now.weight < 0.01)
        stoodUp = true;
    }
    const turns = idleTurns.map((turn) =>
      "clip" in turn ? turn.clip : turn.antic,
    );
    expect(seen.slice(0, turns.length)).toEqual(turns);
    expect(turns).toHaveLength(11);
    expect(overNames).toEqual([
      "Sit_Surprised",
      "Sit_Sneeze",
      "Yawn",
      "Scratch",
    ]);
    expect(stoodUp).toBe(true);
    expect(idling.update(0.05, false)).toBeNull();
    expect(idling.still()).toBe(0);
    expect(idling.update(idleAfter - 0.1, true)).toBeNull();
    expect(idling.update(0.1, true)?.weight).toBeLessThan(0.2);
  });

  it("gives every antic a pose of its own, and turns the dragon round only to chase its tail", () => {
    const names = [
      "play",
      "growl",
      "breathe",
      "butterfly",
      "cute",
      "chase",
      "lick",
    ] as const;
    for (const name of names) {
      const mid = antic(name, 0.55, 1.3);
      const rest = neutral();
      const moved = Object.keys(rest).filter(
        (key) =>
          key !== "paws" &&
          mid[key as keyof typeof rest] !== rest[key as keyof typeof rest],
      );
      expect(moved.length).toBeGreaterThan(3);
      expect(anticTurn(name, 1)).toBeCloseTo(
        name === "chase" ? Math.PI * 2 : 0,
        5,
      );
    }
    expect(antic("breathe", 0.4, 0).jaw).toBeGreaterThan(0.9);
    expect(butterflyAt(0.25, new Vector3()).y).toBeGreaterThan(0.3);
  });
});
