import { Vector3 } from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { novaSlam, novaTicks } from "../src/rules/constants.ts";
import { eggs, plasmaMotes, rooms } from "../src/rules/level.ts";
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
const { loadBeast } = await import("../src/view/beast/load.ts");
const { openingSeconds } = await import("../src/view/opening/opening.ts");
const { propBetween } = await import("../src/view/camera.ts");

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
beforeAll(async () => {
  timeline = timelineOf(wholePlan, 6, 45);
  await loadBeast();
}, 60_000);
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

  it("shows a whole run, from the beam of light to the hatching, filling its box", async () => {
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    const view = createDepthView(canvasWith(new FakeContext(), 960, 540), 2);
    if (view === null) throw new Error("the view was not made");
    // The model is read: the dragon, its opening and the hatchlings are made from it.
    await Promise.resolve();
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
    // The hatchlings are made from the model as the way out nears; let that finish, then watch them hatch.
    await loadBeast();
    await Promise.resolve();
    for (let more = 1; more <= 30; more += 1)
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
    expect(made.renders).toBe(timeline.length + 31);
    expect(made.sizes.at(-1)).toEqual([960, 540]);
    const forward = view.forward();
    expect(Math.hypot(forward.x, forward.z)).toBeCloseTo(1, 5);
    view.dispose();
  }, 120_000);

  it("plays the opening, then gives way to the Depths", async () => {
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    const view = createDepthView(canvasWith(new FakeContext(), 960, 540), 2);
    if (view === null) throw new Error("the view was not made");
    expect(view.openingReady()).toBe(false);
    await loadBeast();
    await Promise.resolve();
    expect(view.openingReady()).toBe(true);
    const state = startRun(4);
    for (let t = 0; t < openingSeconds; t += 0.2)
      view.show({
        alpha: 1,
        opening: t,
        previous: state,
        running: false,
        state,
        time: t * 1000,
      });
    expect(made.renders).toBe(Math.ceil(openingSeconds / 0.2));
    // The page stops passing the opening (it ended, or was skipped): the Depths come back.
    view.show({
      alpha: 1,
      previous: state,
      running: false,
      state,
      time: 9_000,
    });
    expect(view.openingReady()).toBe(false);
    view.show({
      alpha: 1,
      previous: state,
      running: false,
      state,
      time: 9_100,
    });
    expect(made.renders).toBe(Math.ceil(openingSeconds / 0.2) + 2);
    view.dispose();
  }, 60_000);

  it("shows plasma gathered into the dragon, and a nova from its rearing to its blast", () => {
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    const view = createDepthView(canvasWith(new FakeContext(), 960, 540), 1);
    if (view === null) throw new Error("the view was not made");
    const mote = plasmaMotes[0] ?? { x: 0, z: 0 };
    const near = { ...startRun(6), tick: 200, x: mote.x + 300, z: mote.z };
    const taken = {
      ...near,
      motes: near.motes.map((word, i) => (i === 0 ? word | 1 : word)),
      plasma: 1,
      tick: 201,
    };
    let time = 0;
    const show = (state: PlayState, previous: PlayState) => {
      time += 50;
      view.show({ alpha: 1, previous, running: true, state, time });
    };
    show(near, near);
    show(taken, near);
    for (const nova of [
      novaTicks,
      novaTicks - 10,
      novaSlam + 1,
      novaSlam,
      novaSlam - 4,
      1,
      0,
    ])
      show({ ...taken, nova, tick: taken.tick + novaTicks - nova }, taken);
    // Left standing a while, it idles, and the camera comes round to its front.
    for (let more = 0; more < 80; more += 1) show(taken, taken);
    expect(made.renders).toBe(89);
    view.dispose();
  });

  it("keeps props out of the idle shot's way", () => {
    const brazier = { x: -3.5, z: -16.5 };
    const a = new Vector3(brazier.x - 2, 1, brazier.z);
    const b = new Vector3(brazier.x + 2, 1, brazier.z);
    expect(propBetween(a, b)).toBe(true);
    expect(propBetween(a, new Vector3(brazier.x - 2, 1, brazier.z + 3))).toBe(
      false,
    );
    expect(
      propBetween(
        new Vector3(brazier.x, 1, brazier.z - 2),
        new Vector3(brazier.x, 1, brazier.z + 2),
      ),
    ).toBe(true);
    expect(
      propBetween(
        new Vector3(brazier.x + 1, 1, brazier.z - 2),
        new Vector3(brazier.x + 1, 1, brazier.z + 2),
      ),
    ).toBe(false);
  });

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
    ).toBe("over");
    expect(outsideShare(0)).toBe(0);
    expect(outsideShare(-70)).toBe(1);
    expect(outsideShare(-61)).toBeCloseTo(0.5, 5);
  });
});
