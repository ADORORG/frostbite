import { describe, expect, it } from "vitest";

import { beginMoment } from "../src/rules/moment.ts";
import { goodWindow } from "../src/rules/state.ts";
import { advanceTo } from "../src/rules/tick.ts";
import { accepted, led, refusal } from "./support/states.ts";

describe("a challenge nobody is held at", () => {
  const forge = () => beginMoment(led({ touchedTree: true }), "forge");

  it("gives a beat missed a wider window each time, so nobody is held at it", () => {
    let state = forge();
    const wide = goodWindow(state, "cup");
    state = accepted(accepted(state, "act"), "act");
    expect(state.moment?.misses).toBe(2);
    expect(goodWindow(state, "cup")).toBe(wide + 4);
    for (let k = 0; k < 4; k += 1) state = accepted(state, "act");
    expect(goodWindow(state, "cup")).toBe(wide + 6);
    // The next step begins afresh.
    const target = state.moment?.target ?? 0;
    const landed = accepted(advanceTo(state, target), "act");
    expect(landed.moment?.step).toBe(1);
    expect(landed.moment?.misses).toBe(0);
  });

  it("may be walked away from, and waits as it was; but not on the hill", () => {
    const left = accepted(forge(), "leave");
    expect(left.moment).toBeNull();
    expect(left.sparky).toBe(false);
    expect(refusal(left, "leave")).toBe("no moment is going");
    const hill = beginMoment(led({ jackets: true }), "finale");
    expect(refusal(hill, "leave")).toBe("the family sees this one through");
  });
});
