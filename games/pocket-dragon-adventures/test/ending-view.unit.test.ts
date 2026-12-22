import type { Scene as World } from "three";
import { PerspectiveCamera, Vector3 } from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { chinSpot, createEncore, type Scene } from "../src/encore.ts";
import { momentTicks, spillMoment } from "../src/rules/moments.ts";
import type { PlayState } from "../src/rules/types.ts";
import { giantBeats } from "../src/view/lair/giant-beats.ts";
import { compile } from "./support/shaders.ts";
import { won } from "./support/second-states.ts";

// The end of it in three dimensions: the rocket cracked, the ancient dragon made, Defu afraid and carried off, her things falling; and then
// the little dragon and the ancient one, for as long as anybody stays.
const made = vi.hoisted(() => ({ scenes: new Set<unknown>() }));
vi.mock("three", async (importOriginal) => {
  const three = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    outputColorSpace = "";
    shadowMap = { enabled: false, type: 0 };
    toneMapping = 0;
    toneMappingExposure = 1;
    dispose(): void {}
    render(scene: unknown): void {
      made.scenes.add(scene);
    }
    setPixelRatio(): void {}
    setSize(): void {}
  }
  return { ...three, WebGLRenderer: FakeRenderer };
});
const { createDepthView } = await import("../src/view/view.ts");
const { dragons } = await import("../src/view/dragons/catalog.ts");
const { loadDragon } = await import("../src/view/dragons/load.ts");
const { createElder } = await import("../src/view/elder/elder.ts");
const { loadElder } = await import("../src/view/elder/load.ts");
const { createMinding } = await import("../src/view/elder/minding.ts");
const { loadQueen } = await import("../src/view/lair/queen/load.ts");
const { aimAloft } = await import("../src/view/lair/aloft.ts");
const { bounced } = await import("../src/view/lair/surprises.ts");
const { carried } = await import("../src/view/lair/rescue.ts");
const { loadLab } = await import("../src/view/world/lab.ts");

class FakeContext {}
const canvas = {
  clientHeight: 540,
  clientWidth: 960,
  getContext: () => new FakeContext(),
} as unknown as HTMLCanvasElement;
const settle = async (): Promise<void> => {
  for (let k = 0; k < 4; k += 1)
    await new Promise((done) => setTimeout(done, 0));
};
beforeAll(async () => {
  await Promise.all([
    ...dragons.map((dragon) => loadDragon(dragon.id)),
    loadElder(),
    loadLab(),
    loadQueen(),
  ]);
  await settle();
}, 120_000);
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the end, in three dimensions", () => {
  it("is drawn from the first egg bursting to the ancient dragon's bow, and on through everything it does after", async () => {
    vi.stubGlobal("WebGL2RenderingContext", FakeContext);
    const view = createDepthView(canvas, 1);
    if (view === null) throw new Error("the view was not made");
    const end = won();
    let time = 0;
    let previous: PlayState = { ...end, ended: false };
    const show = (state: PlayState, scene: Scene | null = null): void => {
      time += 66;
      view.show({ alpha: 1, previous, running: true, scene, state, time });
      previous = state;
    };
    const film = momentTicks[spillMoment] ?? 0;
    expect(film / 30).toBeGreaterThan(giantBeats.bows);
    for (let t = 0; t < film; t += 4) {
      show({
        ...end,
        cause: null,
        ended: false,
        moment: spillMoment,
        momentAt: end.tick,
        tick: end.tick + t,
      });
      if (t % 200 === 0) await settle();
    }
    // And after: it is walked up to, bows, lifts, is breathed beside, laughs.
    const encore = createEncore(end);
    const seen = new Set<string>();
    const go = (ticks: number, near = false): void => {
      for (let k = 0; k < ticks; k += 1) {
        const now = encore.state();
        const dx = chinSpot.x - now.x;
        const dz = chinSpot.z - now.z;
        const way =
          near && Math.hypot(dx, dz) > 900
            ? (Math.round(Math.atan2(dx, -dz) / (Math.PI / 8)) + 16) % 16
            : -1;
        if (now.way !== way && encore.scene().mood !== "lift")
          encore.input("move", { way });
        encore.tick();
        seen.add(encore.scene().mood);
        if (k % 3 === 0) show(encore.state(), encore.scene());
      }
    };
    go(30);
    go(200, true);
    encore.act();
    go(160);
    encore.act();
    go(60);
    encore.input("fire", { on: 1 });
    go(30);
    encore.input("fire", { on: 0 });
    go(150);
    for (let hop = 0; hop < 3; hop += 1) {
      encore.input("hop");
      go(40);
    }
    go(60);
    expect([...seen].sort()).toEqual(["bow", "fire", "laugh", "lift", "rest"]);
    let shaders = 0;
    for (const scene of made.scenes) shaders += compile(scene as World);
    expect(shaders).toBeGreaterThan(20);
    view.dispose();
  }, 240_000);
});

describe("the ancient dragon", () => {
  it("holds its head high at rest, brings it to the floor to bow, and has room on its brow", async () => {
    const elder = createElder();
    elder.prepare();
    await settle();
    expect(elder.ready()).toBe(true);
    const minding = createMinding();
    const seat = new Vector3();
    const heights = (["rest", "bow", "lift"] as const).map((mood) => {
      const scene: Scene = {
        got: 0,
        gotAt: -999,
        mood,
        said: 0,
        since: 0,
        ticks: 300,
      };
      for (let t = 0; t < 12; t += 0.1) {
        const { pose } = minding.update(
          scene,
          t,
          0.1,
          new Vector3(),
          0,
          new Vector3(1, 0, mood === "rest" ? 20 : 4),
        );
        elder.pose(pose, 0.1);
      }
      elder.group.updateMatrixWorld(true);
      return elder.seat(seat).y;
    });
    const [rest = 0, bow = 0, lift = 0] = heights;
    expect(bow).toBeLessThan(3);
    expect(rest).toBeGreaterThan(bow + 1.5);
    expect(lift).toBeGreaterThan(bow + 3);
  }, 60_000);

  it("is seen from beside the little one, well off the floor, once it has been lifted", () => {
    const camera = new PerspectiveCamera();
    const hero = new Vector3(-6, 7, -160);
    const scene: Scene = {
      got: 0,
      gotAt: 0,
      mood: "lift",
      said: 1,
      since: 0,
      ticks: 400,
    };
    aimAloft(camera, scene, hero, 3);
    expect(camera.position.y).toBeGreaterThan(5);
    expect(camera.position.distanceTo(hero)).toBeLessThan(9);
  });

  it("lets nothing that falls go through the floor, and nobody carried off come back", () => {
    for (let t = 0; t < 5; t += 0.05)
      expect(bounced(4, t)).toBeGreaterThanOrEqual(0);
    expect(bounced(4, 9)).toBeCloseTo(0, 2);
    const from = carried(giantBeats.taken, 0, new Vector3()).clone();
    const gone = carried(giantBeats.gone, 0, new Vector3());
    expect(gone.y).toBeGreaterThan(from.y + 6);
  });
});
