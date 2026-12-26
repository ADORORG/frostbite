import { Color, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { depthsHeld, lastFew, shardHere, shardsLeft } from "../src/hunting.ts";
import { depthsShards } from "../src/rules/omen.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { buildBeacons } from "../src/view/world/beacons.ts";

// The shards still to be found from where the dragon is: twenty-two in the Depths, and the two down the Fire Run once it is running it.
describe("the shards still to be had", () => {
  const start = startRun(3);
  it("are the Depths' own while it explores, and the Fire Run's ahead of it as it escapes", () => {
    expect(shardsLeft(start)).toBe(22);
    expect(lastFew(start)).toBe(false);
    expect(shardHere(start, 22)).toBe(false);
    const nearly: PlayState = { ...start, shards: depthsShards & ~0b1001 };
    expect(shardsLeft(nearly)).toBe(2);
    expect(depthsHeld(nearly)).toBe(20);
    expect(lastFew(nearly)).toBe(true);
    expect(shardHere(nearly, 0)).toBe(true);
    const running: PlayState = {
      ...nearly,
      phase: "escape",
      x: -20_000,
    };
    expect(shardHere(running, 0)).toBe(false);
    expect(shardsLeft(running)).toBe(2);
    expect(shardsLeft({ ...running, x: -40_000 })).toBe(1);
    expect(shardsLeft({ ...running, shards: 0xff_ffff })).toBe(0);
  });

  it("stand in tall lights, seen through the walls when they are to be, and gone once dark", () => {
    const beacons = buildBeacons(2);
    const where = new Vector3(1, 2, 3);
    beacons.set(0, where, new Color("#ff0000"), 1.2);
    beacons.set(1, where, new Color("#00ff00"), 0);
    beacons.done(4, true);
    const look = beacons.mesh.material;
    expect(Array.isArray(look) ? null : look.depthTest).toBe(false);
    beacons.done(5, false);
    expect(Array.isArray(look) ? null : look.depthTest).toBe(true);
    const sizes = [0, 16].map((k) => beacons.mesh.instanceMatrix.array[k]);
    expect(sizes).toEqual([1, 0]);
  });
});
