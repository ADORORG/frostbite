import { describe, expect, it } from "vitest";

import { effects } from "../src/audio.ts";
import { createSounding } from "../src/page/sounding.ts";
import { collides } from "./support/solid.ts";
import { relics } from "../src/rules/collect.ts";
import { lamps, things } from "../src/rules/things.ts";
import type { PlayState } from "../src/rules/types.ts";
import { groundUnder, stepOn } from "../src/sound/steps.ts";
import { led } from "./support/states.ts";

// Walks the lead from one point to another, a frame at a time, and says what was heard.
function walked(
  from: readonly [number, number],
  to: readonly [number, number],
  seconds: number,
  fields: Partial<PlayState> = {},
): string[] {
  const heard: string[] = [];
  const sounding = createSounding((effect) => heard.push(effect));
  const frames = Math.round(seconds * 30);
  for (let k = 0; k <= frames; k += 1) {
    const t = k / frames;
    sounding.update(
      led({
        tick: 100 + k,
        x: Math.round(from[0] + (to[0] - from[0]) * t),
        z: Math.round(from[1] + (to[1] - from[1]) * t),
        ...fields,
      }),
      k * (1000 / 30),
    );
  }
  return heard;
}
const starting = (heard: readonly string[], ...names: string[]): string[] =>
  heard.filter((one) => names.some((name) => one.startsWith(name)));

describe("what is heard as the lead goes about", () => {
  it("answers each step with the floor that is underfoot, never the same one twice running", () => {
    const dry = { paved: () => false, wet: () => false };
    expect(groundUnder({ x: 0, z: 4_000 }, dry)).toBe("stone");
    expect(groundUnder({ x: -8_000, z: 4_500 }, dry)).toBe("tile");
    expect(groundUnder({ x: -8_000, z: 10_000 }, dry)).toBe("cork");
    expect(groundUnder({ x: 8_000, z: 5_000 }, dry)).toBe("boards");
    expect(groundUnder({ x: 7_000, z: 10_000 }, dry)).toBe("carpet");
    expect(groundUnder({ x: 0, z: -12_000 }, dry)).toBe("grass");
    expect(
      groundUnder({ x: 0, z: -3_000 }, { ...dry, paved: () => true }),
    ).toBe("stone");
    expect(groundUnder({ x: 0, z: -3_000 }, { ...dry, wet: () => true })).toBe(
      "water",
    );
    for (const ground of ["boards", "carpet", "grass", "water"] as const)
      for (let count = 0; count < 6; count += 1) {
        expect(stepOn(ground, count)).not.toBe(stepOn(ground, count + 1));
        expect(effects[stepOn(ground, count)].length).toBeGreaterThan(1);
      }
  });

  it("steps once for every stride walked: about two a second, and none standing still", () => {
    const across = walked([4_500, 4_300], [9_900, 4_300], 4);
    const steps = starting(across, "boards");
    expect(steps.length).toBeGreaterThanOrEqual(6);
    expect(steps.length).toBeLessThanOrEqual(9);
    expect(
      starting(walked([6_000, 4_300], [6_000, 4_300], 4), "boards"),
    ).toEqual([]);
    // Taken somewhere all at once is not a stride.
    const heard: string[] = [];
    const sounding = createSounding((effect) => heard.push(effect));
    sounding.update(led({ tick: 1, x: 0, z: 4_000 }), 0);
    sounding.update(led({ tick: 2, x: 9_000, z: 4_000 }), 33);
    expect(starting(heard, "boards", "stone")).toEqual([]);
  });

  it("slides the front door open and shut, and lands from a jump", () => {
    const heard = walked([0, 6_500], [0, -5_500], 8);
    expect(heard).toContain("doorOpen");
    expect(heard.lastIndexOf("doorShut")).toBeGreaterThan(
      heard.indexOf("doorOpen"),
    );
    const jumped: string[] = [];
    const sounding = createSounding((effect) => jumped.push(effect));
    sounding.lands(500);
    sounding.update(led({ tick: 1 }), 0);
    sounding.update(led({ tick: 2 }), 400);
    expect(jumped).not.toContain("land");
    sounding.update(led({ tick: 3 }), 520);
    sounding.update(led({ tick: 4 }), 560);
    expect(jumped.filter((one) => one === "land")).toHaveLength(1);
  });

  it("has crickets, wind and an owl out of doors, water by the pond and leaves by the tree, and quiet between runs", () => {
    const outside = walked([-4_000, -12_000], [-4_000, -12_000], 60);
    expect(starting(outside, "cricket").length).toBeGreaterThan(15);
    expect(starting(outside, "wind").length).toBeGreaterThan(3);
    expect(outside).toContain("owl");
    const inside = walked([1_500, 4_500], [1_500, 4_500], 30);
    expect(inside).toContain("leaves");
    expect(starting(inside, "cricket", "wind", "owl")).toEqual([]);
    expect(walked([-9_500, -13_000], [-9_500, -13_000], 20)).toContain(
      "lapping",
    );
    expect(walked([0, 4_000], [0, 9_000], 3, { ended: true })).toEqual([]);
    const heard: string[] = [];
    createSounding((effect) => heard.push(effect)).update(null, 0);
    expect(heard).toEqual([]);
  });
});

describe("what stands on one foot", () => {
  it("lets nobody stand inside a lamp or a relic's stand", () => {
    for (const { id, x, z } of [...lamps, ...relics])
      expect([id, collides({ x, z })]).toEqual([id, true]);
  });

  it("crackles by a fire that burns, one breath running into the next, and not by a cold one or from the hill", () => {
    const west = things.findIndex(({ id }) => id === "firewest");
    const lit = { thingsOn: things.map((_, k) => k === west) };
    const by = [-2_500, -8_600] as const;
    const heard = starting(walked(by, by, 4, lit), "fire");
    expect(heard.length).toBeGreaterThanOrEqual(3);
    expect(starting(walked(by, by, 4), "fire")).toEqual([]);
    const far = [0, -20_000] as const;
    expect(starting(walked(far, far, 4, lit), "fire")).toEqual([]);
  });
});
