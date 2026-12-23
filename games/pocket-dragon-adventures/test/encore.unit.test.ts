import { describe, expect, it } from "vitest";

import {
  aloft,
  backOf,
  chinSpot,
  climbFor,
  createEncore,
  dropNames,
  dropSpots,
  type Encore,
  flightFor,
  inEncore,
} from "../src/encore.ts";
import { elderAt, seated, stepOn } from "../src/riding.ts";
import { rocket, shaftSize } from "../src/rules/places.ts";
import type { PlayState } from "../src/rules/types.ts";
import { won } from "./support/second-states.ts";

const go = (encore: Encore, x: number, z: number, near = 500): void => {
  for (let k = 0; k < 1_500; k += 1) {
    const now = encore.state();
    const dx = x - now.x;
    const dz = z - now.z;
    if (Math.hypot(dx, dz) < near) break;
    const way = (Math.round(Math.atan2(dx, -dz) / (Math.PI / 8)) + 16) % 16;
    if (now.way !== way) encore.input("move", { way });
    encore.tick();
  }
  encore.input("move", { way: -1 });
};
const wait = (encore: Encore, ticks: number): void => {
  for (let k = 0; k < ticks; k += 1) encore.tick();
};

describe("after the end", () => {
  it("goes on from the run that was won, and neither ends nor lets anything be lost", () => {
    const state: PlayState = won();
    expect(inEncore(state)).toBe(false);
    const encore = createEncore(state);
    expect(inEncore(encore.state())).toBe(true);
    expect(encore.state().lair?.spilled).toBe(true);
    encore.input("fire", { on: 1 });
    wait(encore, 3_000);
    const now = encore.state();
    expect(now.ended).toBe(false);
    expect(now.health).toBe(1_000);
    expect(now.phase).toBe("lair");
    expect(now.rolls).toBe(state.rolls);
  });

  it("keeps out of the ancient dragon, whichever way it is walked into", () => {
    const encore = createEncore(won());
    go(encore, elderAt.x, elderAt.z);
    const { x, z } = encore.state();
    expect(Math.hypot(x - elderAt.x, z - elderAt.z)).toBeGreaterThan(1_000);
  });

  it("has it bow, take the little one on its brow and set it down", () => {
    const encore = createEncore(won());
    expect(encore.scene().mood).toBe("rest");
    go(encore, chinSpot.x, chinSpot.z, 700);
    wait(encore, 40);
    expect(encore.scene().mood).toBe("bow");
    expect(encore.scene().said).toBe(1);
    encore.act();
    expect(encore.scene().mood).toBe("ride");
    // Up there it stays put on its brow, and the ancient one goes where it says, breathing fire at a word.
    const { x, z } = encore.state();
    encore.input("move", { way: 4 });
    encore.input("run", { on: 1 });
    encore.input("fire", { on: 1 });
    wait(encore, 90);
    expect(encore.state()).toMatchObject({ breathing: true, way: 4, x, z });
    const { stead } = encore.scene();
    expect(stead.x).toBeGreaterThan(seated.x + 1_000);
    expect(stead.falls).toBeGreaterThan(0);
    encore.input("fire", { on: 0 });
    expect(encore.scene().blowing).toBe(false);
    encore.act();
    expect(encore.scene().mood).toBe("bow");
    expect(encore.scene().stead.pace).toBe(0);
    go(encore, 0, -157_000);
    expect(encore.scene().mood).toBe("rest");
  });

  it("is climbed by its tail, and flown away on to the end", () => {
    const encore = createEncore(won());
    // Round behind it.
    go(encore, -13_000, -160_000, 900);
    go(encore, backOf(seated).x, backOf(seated).z, 3_000);
    encore.act();
    expect(encore.scene()).toMatchObject({ behind: true, mood: "climb" });
    // On its way up nothing else is listened to.
    expect(encore.input("hop").ok).toBe(false);
    wait(encore, climbFor + 1);
    expect(encore.scene().mood).toBe("ride");
    encore.input("fly");
    expect(encore.scene().mood).toBe("ride");
    wait(encore, 50);
    encore.input("fly");
    expect(encore.scene().mood).toBe("fly");
    encore.act();
    expect(encore.scene().mood).toBe("fly");
    wait(encore, flightFor + 1);
    expect(encore.scene().mood).toBe("title");
    expect(aloft("title")).toBe(true);
    wait(encore, 100);
    expect(encore.scene().mood).toBe("title");
  });

  it("can have its last flight cut short", () => {
    const encore = createEncore(won());
    go(encore, chinSpot.x, chinSpot.z, 700);
    wait(encore, 40);
    encore.act();
    wait(encore, 50);
    encore.input("hop");
    wait(encore, 40);
    encore.act();
    expect(encore.scene().mood).toBe("title");
  });

  it("is answered with fire for its fire, and laughed at for its bouncing", () => {
    const encore = createEncore(won());
    go(encore, chinSpot.x, chinSpot.z, 700);
    wait(encore, 60);
    encore.input("fire", { on: 1 });
    wait(encore, 30);
    encore.input("fire", { on: 0 });
    wait(encore, 40);
    expect(encore.scene().mood).toBe("fire");
    wait(encore, 100);
    expect(encore.scene().mood).not.toBe("fire");
    for (let k = 0; k < 3; k += 1) {
      encore.input("hop");
      wait(encore, 60);
    }
    expect(encore.scene().mood).toBe("laugh");
  });

  it("lets everything Defu dropped be picked up, once", () => {
    const encore = createEncore(won());
    // Round the rocket by the east, and back by the west.
    go(encore, dropSpots.plans.x, dropSpots.plans.z, 700);
    go(encore, 7_500, -164_000);
    go(encore, 7_500, -177_000);
    for (const name of ["sack", "teddy", "codex", "mirror"] as const)
      go(encore, dropSpots[name].x, dropSpots[name].z, 700);
    expect(encore.scene().got).toBe(2 ** dropNames.length - 1);
    const { gotAt } = encore.scene();
    wait(encore, 5);
    expect(encore.scene().gotAt).toBe(gotAt);
  });
});

describe("the ancient dragon as it is ridden", () => {
  it("takes time to turn and to get going, and stops when it is let go", () => {
    let now = stepOn(seated, 12, false);
    expect(now.pace).toBeLessThan(10);
    for (let k = 0; k < 120; k += 1) now = stepOn(now, 12, false);
    const walking = now.pace;
    expect(walking).toBeGreaterThan(50);
    for (let k = 0; k < 60; k += 1) now = stepOn(now, 12, true);
    expect(now.pace).toBeGreaterThan(walking * 1.4);
    for (let k = 0; k < 200; k += 1) now = stepOn(now, -1, false);
    expect(now.pace).toBeLessThan(1);
  });

  it("keeps its shoulders off the walls and the rocket, whichever way it is sent", () => {
    for (let way = 0; way < 16; way += 1) {
      let now = seated;
      for (let k = 0; k < 400; k += 1) {
        now = stepOn(now, way, true);
        const off = Math.hypot(now.x - rocket.x, now.z - rocket.z);
        expect(off).toBeLessThan(12_600);
        expect(off).toBeGreaterThan(shaftSize + 2_000);
      }
    }
  });
});
