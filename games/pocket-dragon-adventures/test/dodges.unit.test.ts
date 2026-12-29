import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { onTree, strikes, topples } from "../src/view/opening/hazards.ts";
import { castOf, lineAt, nearest, placeAt } from "../src/view/opening/plan.ts";
import { pictureAt, shotStarts, storyAt } from "../src/view/opening/story.ts";

// The opening's dangers are real: each hazard goes through the place its dragon would have been, and misses every dragon because it dodged.

// A dragon's middle over its feet, about how thick it is there, and its half length (the opening's dragons are 0.7 m tall and 1.1 long).
const middle = new Vector3(0, 0.33, 0);
const body = 0.3;
const half = 0.5;

describe("the opening's near misses", () => {
  it("would each have hit the dragon it is aimed at", () => {
    expect(strikes.length).toBeGreaterThanOrEqual(12);
    for (const strike of strikes) {
      if (strike.shot === 4 || strike.shot === 5) continue;
      const line = lineAt(strike.shot, strike.slot, strike.story).add(middle);
      expect(
        strike.gap(line),
        `shot ${String(strike.shot)} slot ${String(strike.slot)} at ${String(strike.story)}`,
      ).toBeLessThan(half);
    }
  });

  it("miss all four dragons in the shot, but only just the one they are aimed at", () => {
    for (const strike of strikes) {
      if (strike.shot === 4 || strike.shot === 5) continue;
      castOf[strike.shot].forEach((id, slot) => {
        const placed = placeAt(id, slot, false, strike.story);
        // Ducked flat, a dragon's middle is lower.
        const low = 0.33 - 0.13 * (placed.over.duck ?? 0);
        const gap = strike.gap(placed.at.clone().add(middle.clone().setY(low)));
        const where = `shot ${String(strike.shot)} slot ${String(slot)} at ${String(strike.story)}`;
        expect(gap, where).toBeGreaterThan(body - 0.08);
        if (slot === strike.slot) expect(gap, where).toBeLessThan(1.3);
      });
    }
  });
});

describe("the run to the portal", () => {
  const fallen = topples[2];
  it("drops its tree on the one dragon that has just leapt, and on nobody else", () => {
    if (fallen === undefined) throw new Error("no last tree");
    for (let story = fallen.land; story < 11.6; story += 0.02)
      for (let slot = 0; slot < 17; slot += 1) {
        const placed = placeAt("tiger", slot, slot % 5 === 0, story);
        if (!placed.shown) continue;
        const { at } = placed;
        // The trunk where it lies across the path, against the dragon from nose to tail.
        const along = (at.x - fallen.foot.x) / Math.sin(fallen.rest);
        const trunk = onTree(fallen, story, along);
        const reach = Math.max(0, Math.abs(at.z - trunk.z) - 0.55);
        const gap = Math.hypot(reach, Math.max(0, at.y + 0.08 - trunk.y));
        expect(
          gap,
          `slot ${String(slot)} at ${story.toFixed(2)}`,
        ).toBeGreaterThan(0.12);
      }
    const under = placeAt("tiger", nearest, false, fallen.land + 0.03).at;
    expect(Math.abs(under.z - fallen.foot.z)).toBeLessThan(0.2);
    expect(under.y).toBeGreaterThan(0.9);
  });
});

describe("the opening's clock", () => {
  it("only ever runs forward, slowing for the near misses, and gives its time back", () => {
    let last = -1;
    for (let t = 0; t < 15; t += 0.02) {
      const story = storyAt(t);
      expect(story).toBeGreaterThan(last);
      last = story;
    }
    expect(storyAt(pictureAt(9.2))).toBeCloseTo(9.2, 5);
    expect(pictureAt(shotStarts[3])).toBeGreaterThan(shotStarts[3] + 0.5);
  });
});
