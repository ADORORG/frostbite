import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { eggs, rooms } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { wholePlan } from "./support/plan.ts";
import { timelineOf } from "./support/timeline.ts";

// A stand-in for three's WebGL renderer (the tests have no WebGL): it notes what it is asked to do, and can be told to fail.
const made = vi.hoisted(() => ({
  fail: false,
  renders: 0,
  sizes: [] as (readonly [number, number])[],
}));

vi.mock("three", async (importOriginal) => {
  const three = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    outputColorSpace = "";
    shadowMap = { enabled: false, type: 0 };
    toneMapping = 0;
    toneMappingExposure = 1;
    constructor() {
      if (made.fail) throw new Error("no WebGL here");
    }
    dispose(): void {}
    render(): void {
      made.renders += 1;
    }
    setPixelRatio(): void {}
    setSize(width: number, height: number): void {
      made.sizes.push([width, height]);
    }
  }
  return { ...three, WebGLRenderer: FakeRenderer };
});

const { createDepthView, outsideShare, shotFor } =
  await import("../src/view/view.ts");

class FakeContext {}
const canvasWith = (
  context: unknown,
  width = 0,
  height = 0,
): HTMLCanvasElement =>
  ({
    clientHeight: height,
    clientWidth: width,
    getContext: () => context,
  }) as unknown as HTMLCanvasElement;

let timeline: PlayState[] = [];
beforeAll(() => {
  timeline = timelineOf(wholePlan, 6, 45);
});
afterEach(() => {
  vi.unstubAllGlobals();
  made.fail = false;
  made.renders = 0;
  made.sizes = [];
});

describe("the three-dimensional view", () => {
  it("is not made where the browser has no WebGL 2, or it cannot be had", () => {
    expect(createDepthView(canvasWith(new FakeContext()), 1)).toBeNull();
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    expect(createDepthView(canvasWith(null), 1)).toBeNull();
    made.fail = true;
    expect(createDepthView(canvasWith(new FakeContext()), 1)).toBeNull();
  });

  it("shows a whole run, from the beam of light to the hatching, filling its box", () => {
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    const view = createDepthView(canvasWith(new FakeContext(), 960, 540), 2);
    if (view === null) throw new Error("the view was not made");
    const first = timeline[0] ?? startRun(6);
    view.show({
      alpha: 1,
      previous: first,
      running: false,
      state: first,
      time: 0,
    });
    let previous = first;
    timeline.forEach((state, index) => {
      view.show({
        alpha: 0.5,
        previous,
        running: true,
        state,
        time: 100 + index * 50,
      });
      previous = state;
    });
    const last = timeline.at(-1) ?? first;
    for (let more = 1; more <= 12; more += 1)
      view.show({
        alpha: 1,
        previous: last,
        running: true,
        state: last,
        time: 100 + timeline.length * 50 + more * 400,
      });
    view.show({
      alpha: 1,
      draw: false,
      previous: last,
      running: false,
      state: last,
      time: 1e6,
    });
    expect(made.renders).toBe(timeline.length + 13);
    expect(made.sizes.at(-1)).toEqual([960, 540]);
    const forward = view.forward();
    expect(Math.hypot(forward.x, forward.z)).toBeCloseTo(1, 5);
    view.dispose();
  }, 120_000);

  it("draws lighter where the machine is slower, and outside of a run", () => {
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    const view = createDepthView(canvasWith(new FakeContext()), 0);
    if (view === null) throw new Error("the view was not made");
    const state = startRun(1);
    view.show({ alpha: 1, previous: state, running: false, state, time: 0 });
    expect(made.sizes.at(-1)).toEqual([640, 360]);
    expect(made.renders).toBe(1);
  }, 60_000);
});

describe("the shots", () => {
  it("follow the moment: the arrival, the nest, the collapse, the hatching and the end", () => {
    const base = startRun(1);
    const nest = eggs[2] ?? { x: 0, z: 0 };
    expect(shotFor(base, false)).toBe("arrive");
    expect(shotFor({ ...base, tick: 10 }, true)).toBe("arrive");
    expect(shotFor({ ...base, tick: 10, way: 2 }, true)).toBe("follow");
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
    ).toBe("over");
    expect(outsideShare(0)).toBe(0);
    expect(outsideShare(-70)).toBe(1);
    expect(outsideShare(-61)).toBeCloseTo(0.5, 5);
  });
});
