import { describe, expect, it } from "vitest";

import { eggs, rooms } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import { outsideShare, shotFor } from "../src/view/shots.ts";

// Which shot the camera takes for each moment of a run, and how far out of the Depths the dragon has come.
describe("the shots", () => {
  it("follow the moment: the arrival, the nest, the collapse, the hatching and the end", () => {
    const base = startRun(1);
    const nest = eggs[2] ?? { x: 0, z: 0 };
    expect(shotFor(base, false)).toBe("arrive");
    expect(shotFor({ ...base, tick: 10 }, true)).toBe("arrive");
    expect(shotFor({ ...base, tick: 100, way: 2 }, true)).toBe("follow");
    expect(shotFor({ ...base, tick: 100 }, true, true)).toBe("idle");
    expect(
      shotFor(
        { ...base, cause: "hatched", ended: true, tick: 400 },
        true,
        true,
      ),
    ).toBe("follow");
    expect(
      shotFor(
        {
          ...base,
          eggs: 0b011,
          lit: 0b1111,
          read: 0b111,
          tick: 400,
          x: nest.x,
          z: nest.z + 1_500,
        },
        true,
      ),
    ).toBe("nest");
    expect(
      shotFor({ ...base, phase: "escape", tick: 400, x: 2_000 }, true),
    ).toBe("collapse");
    expect(
      shotFor(
        { ...base, phase: "escape", tick: 400, x: rooms.fireRun.x1 - 1_000 },
        true,
      ),
    ).toBe("follow");
    expect(shotFor({ ...base, phase: "hatching", tick: 400 }, true)).toBe(
      "hatch",
    );
    expect(
      shotFor({ ...base, cause: "fainted", ended: true, tick: 400 }, true),
    ).toBe("faint");
    expect(
      shotFor({ ...base, cause: "left", ended: true, tick: 400 }, true),
    ).toBe("over");
    expect(outsideShare(0)).toBe(0);
    expect(outsideShare(-70)).toBe(1);
    expect(outsideShare(-61)).toBeCloseTo(0.5, 5);
  });
});
