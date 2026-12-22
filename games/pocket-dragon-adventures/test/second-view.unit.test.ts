import {
  type Material,
  Mesh,
  type Object3D,
  type Scene,
  ShaderLib,
  type WebGLRenderer,
} from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { launchMoment, momentTicks } from "../src/rules/moments.ts";
import type { PlayState } from "../src/rules/types.ts";
import { lairPlan, wholePlan } from "./support/plan.ts";
import { timelineOf } from "./support/timeline.ts";

// The second quest in three dimensions, from Defu reading her codex to the giant dragon, and the secret garden: every place is made, drawn
// and moved through a run a bot plays, with every model read; and what its shaders add to three's own is really put in.
const made = vi.hoisted(() => ({
  renders: 0,
  scenes: new Set<unknown>(),
}));
vi.mock("three", async (importOriginal) => {
  const three = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    outputColorSpace = "";
    shadowMap = { enabled: false, type: 0 };
    toneMapping = 0;
    toneMappingExposure = 1;
    dispose(): void {}
    render(scene: unknown): void {
      made.renders += 1;
      made.scenes.add(scene);
    }
    setPixelRatio(): void {}
    setSize(): void {}
  }
  return { ...three, WebGLRenderer: FakeRenderer };
});
const { createDepthView } = await import("../src/view/view.ts");
const { loadDragon } = await import("../src/view/dragons/load.ts");
const { dragons } = await import("../src/view/dragons/catalog.ts");
const { loadLab } = await import("../src/view/world/lab.ts");
const { loadTreasures } = await import("../src/view/treasures/load.ts");
const { loadQueen } = await import("../src/view/lair/queen/load.ts");
const { createDefu } = await import("../src/view/lair/defu.ts");
const { moods } = await import("../src/view/lair/queen/poses.ts");

class FakeContext {}
const canvas = {
  clientHeight: 540,
  clientWidth: 960,
  getContext: () => new FakeContext(),
} as unknown as HTMLCanvasElement;
const settle = async (): Promise<void> => {
  for (let k = 0; k < 3; k += 1)
    await new Promise((done) => setTimeout(done, 0));
};

let run: PlayState[] = [];
let garden: PlayState[] = [];
beforeAll(async () => {
  run = timelineOf(lairPlan, 3, 24, "lair");
  garden = timelineOf(wholePlan, 2, 30).filter(
    (state) => state.vault && state.phase === "explore" && state.climbs < 3,
  );
  await Promise.all([
    ...dragons.map((dragon) => loadDragon(dragon.id)),
    loadLab(),
    loadTreasures(),
    loadQueen(),
  ]);
  await settle();
}, 120_000);
afterEach(() => {
  vi.unstubAllGlobals();
  made.renders = 0;
});

const compile = (root: Object3D): number => {
  const seen = new Set<Material>();
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const materials: readonly Material[] = Array.isArray(part.material)
      ? part.material
      : [part.material];
    for (const material of materials) seen.add(material);
  });
  let changed = 0;
  for (const material of seen) {
    const program = {
      fragmentShader: ShaderLib.physical.fragmentShader,
      uniforms: {},
      vertexShader: ShaderLib.physical.vertexShader,
    };
    material.onBeforeCompile(program as never, {} as WebGLRenderer);
    if (program.fragmentShader === ShaderLib.physical.fragmentShader) continue;
    changed += 1;
    // Nothing it meant to find was missing, and every brace it opened it closed.
    expect(program.fragmentShader).toContain("#include <opaque_fragment>");
    expect(program.fragmentShader.split("{").length).toBe(
      program.fragmentShader.split("}").length,
    );
  }
  return changed;
};

describe("the second quest in three dimensions", () => {
  it("is drawn from the codex to the giant dragon, every place of it", async () => {
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    const view = createDepthView(canvas, 1);
    if (view === null) throw new Error("the view was not made");
    let previous = run[0];
    let phase = "";
    let drawn = 0;
    for (const [index, state] of run.entries()) {
      const now = `${state.phase}${String(state.lair?.stage)}${String(state.moment)}`;
      const show = (alpha: number): void => {
        drawn += 1;
        view.show({
          alpha,
          previous: previous ?? state,
          running: true,
          state,
          time: index * 90 + alpha * 40,
        });
      };
      show(0.4);
      // Whatever is made as a place is come to is let finish, then seen.
      if (now !== phase) {
        phase = now;
        await settle();
        show(0.8);
      }
      previous = state;
    }
    expect(made.renders).toBe(drawn);
    const forward = view.forward();
    expect(Math.hypot(forward.x, forward.z)).toBeCloseTo(1, 5);
    // The rocket flying off into the sun, which the bot does not let happen.
    const top = run
      .filter((state) => state.lair?.stage === 3 && !state.lair.spilled)
      .at(-1);
    if (top?.lair === undefined || top.lair === null)
      throw new Error("it never got to the top");
    const long = momentTicks[launchMoment] ?? 0;
    for (let t = 0; t < long; t += 9) {
      const flying: PlayState = {
        ...top,
        lair: { ...top.lair, rockets: 1 },
        moment: launchMoment,
        momentAt: top.tick,
        tick: top.tick + t,
      };
      view.show({
        alpha: 1,
        previous: flying,
        running: true,
        state: flying,
        time: 900_000 + t * 33,
      });
    }
    let shaders = 0;
    for (const scene of made.scenes) shaders += compile(scene as Scene);
    expect(shaders).toBeGreaterThan(40);
    view.dispose();
  }, 240_000);

  it("draws the way up through the ceiling, the garden and the way down", async () => {
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    const view = createDepthView(canvas, 1);
    if (view === null) throw new Error("the view was not made");
    expect(garden.some((state) => state.aloft)).toBe(true);
    let previous = garden[0];
    for (const [index, state] of garden.entries()) {
      view.show({
        alpha: 0.5,
        previous: previous ?? state,
        running: true,
        state,
        time: index * 120,
      });
      if (index % 25 === 0) await settle();
      previous = state;
    }
    expect(made.renders).toBe(garden.length);
    view.dispose();
  }, 240_000);
});

describe("Defu", () => {
  it("has a bearing for every mood, talks, blinks, and looks at who she is talking to", async () => {
    const defu = createDefu(1);
    await settle();
    let time = 0;
    for (const mood of Object.keys(moods) as (keyof typeof moods)[])
      for (const talking of [false, true])
        for (let f = 0; f < 45; f += 1) {
          time += 1 / 15;
          defu.update(time, 1 / 15, mood, talking);
        }
    let bones = 0;
    defu.group.traverse((part) => {
      if (part.type !== "Bone") return;
      bones += 1;
      expect(Number.isFinite(part.rotation.x + part.rotation.y)).toBe(true);
    });
    expect(bones).toBeGreaterThan(30);
    expect(compile(defu.group)).toBeGreaterThan(3);
  }, 60_000);
});
