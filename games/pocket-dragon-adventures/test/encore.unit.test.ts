import { describe, expect, it } from "vitest";

import {
  chinSpot,
  createEncore,
  dropNames,
  dropSpots,
  elderAt,
  type Encore,
  inEncore,
} from "../src/encore.ts";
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

  it("has it bow, lift the little one and set it down", () => {
    const encore = createEncore(won());
    expect(encore.scene().mood).toBe("rest");
    go(encore, chinSpot.x, chinSpot.z, 700);
    wait(encore, 40);
    expect(encore.scene().mood).toBe("bow");
    expect(encore.scene().said).toBe(1);
    encore.act();
    expect(encore.scene().mood).toBe("lift");
    // Up there it stays put.
    const { x, z } = encore.state();
    encore.input("move", { way: 4 });
    wait(encore, 60);
    expect(encore.state()).toMatchObject({ x, z });
    encore.input("hop");
    expect(encore.scene().mood).toBe("bow");
    go(encore, 0, -157_000);
    expect(encore.scene().mood).toBe("rest");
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
