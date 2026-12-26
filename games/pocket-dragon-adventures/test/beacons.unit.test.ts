import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { createBeacons, farFrom, things } from "../src/view/beacons.ts";
import { createGlows } from "../src/view/fx/glow.ts";

// What can be used or broken glows, brighter the nearer the dragon, and stops once it has been.
const start = startRun(1);
const by = (kind: string): Vector3 => {
  const thing = things.find((one) => one.kind === kind);
  if (thing === undefined) throw new Error(`nothing to ${kind}`);
  return new Vector3(thing.at.x, 0, thing.at.z + thing.half.z + 0.8);
};
const written = (state: PlayState, hero: Vector3): number => {
  const beacons = createBeacons();
  let count = 0;
  for (let k = 0; k < 6; k += 1)
    count = beacons.update(state, hero, k / 30, 1 / 30, createGlows(400), 3);
  return count;
};

describe("the beacons", () => {
  it("mark every kind of thing there is to use, take or break", () => {
    expect(new Set(things.map((thing) => thing.kind))).toEqual(
      new Set(["light", "read", "take", "burn", "break", "home"]),
    );
    const [first] = things;
    if (first === undefined) throw new Error("no things");
    expect(farFrom(first, first.at.x, first.at.z)).toBe(0);
    expect(
      farFrom(first, first.at.x + first.half.x + 2, first.at.z),
    ).toBeCloseTo(2, 5);
  });

  it("glow as the dragon comes near, and are gone once used", () => {
    expect(written(start, by("break"))).toBeGreaterThan(4);
    expect(written(start, by("light"))).toBeGreaterThan(4);
    expect(
      written(
        {
          ...start,
          broken: 0b111,
          burnt: 0b111,
          eggs: 0b11,
          lit: 0xffff,
          read: 0b111,
        },
        by("break"),
      ),
    ).toBe(0);
    // Dragon vision shows them from afar.
    const far = by("light").add(new Vector3(0, 0, 14));
    expect(written({ ...start, vision: 30 }, far)).toBeGreaterThan(
      written(start, far),
    );
    expect(written({ ...start, phase: "out" }, by("home"))).toBeGreaterThan(0);
  });
});
