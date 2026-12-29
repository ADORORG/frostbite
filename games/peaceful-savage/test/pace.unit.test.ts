import { describe, expect, it } from "vitest";

import {
  coarsest,
  createPace,
  eases,
  mostPixels,
  ratioFor,
  slowMs,
  watched,
} from "../src/view/pace.ts";

describe("keeping up", () => {
  const after = (ms: number, frames: number, pace = createPace()) => {
    let ease = pace.update(0);
    for (let k = 0; k < frames; k += 1) ease = pace.update(ms);
    return ease;
  };

  it("asks for everything while frames come in time", () => {
    expect(after(16.7, watched * 10)).toBe(eases[0]);
    expect(after(slowMs, watched * 10)).toBe(eases[0]);
  });

  it("asks for less, a step at a time, where they do not, and stops at the last step", () => {
    expect(after(40, watched - 1)).toBe(eases[0]);
    expect(after(40, watched)).toBe(eases[1]);
    expect(after(40, watched * 2)).toBe(eases[2]);
    expect(after(40, watched * 40)).toBe(eases.at(-1));
    // Each step asks for less than the one before.
    eases.slice(1).forEach((ease, k) => {
      expect(ease.sharp).toBeLessThan(eases[k]?.sharp ?? 0);
      expect(ease.shadowEvery).toBeGreaterThanOrEqual(
        eases[k]?.shadowEvery ?? 9,
      );
    });
  });

  it("does not take a page that was hidden for a slow one, nor go back up", () => {
    expect(after(5_000, watched * 5)).toBe(eases[0]);
    const pace = createPace();
    after(40, watched, pace);
    expect(after(10, watched * 5, pace)).toBe(eases[1]);
  });

  it("never draws more pixels than an eye needs", () => {
    expect(ratioFor(1_280, 720, 1, 1)).toBe(1);
    const big = ratioFor(3_840, 2_160, 2, 1);
    expect(3_840 * 2_160 * big * big).toBeCloseTo(mostPixels, -1);
    // Nor so few that lines turn to stairs, unless that is what was asked for.
    expect(ratioFor(1_280, 720, 1, 0.88)).toBeCloseTo(0.88);
    expect(ratioFor(1_280, 720, 1, 0.5)).toBe(coarsest);
    expect(ratioFor(1_280, 720, 0.3, 0.5)).toBe(0.3);
  });
});
