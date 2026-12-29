import type { Scene as World } from "three";
import { PerspectiveCamera, Vector3 } from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import {
  aloft,
  chinSpot,
  createEncore,
  flightFor,
  type Scene,
} from "../src/encore.ts";
import { seated } from "../src/riding.ts";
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
const { createAloft } = await import("../src/view/lair/aloft.ts");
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
    // And after: it is walked up to, bows, is breathed beside, laughs, is climbed and ridden, and flies away.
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
        if (now.way !== way && !aloft(encore.scene().mood))
          encore.input("move", { way });
        encore.tick();
        seen.add(encore.scene().mood);
        if (k % 3 === 0) show(encore.state(), encore.scene());
      }
    };
    go(30);
    go(200, true);
    encore.input("fire", { on: 1 });
    go(30);
    encore.input("fire", { on: 0 });
    go(150);
    for (let hop = 0; hop < 3; hop += 1) {
      encore.input("hop");
      go(40);
    }
    go(60);
    go(90, true);
    encore.act();
    expect(encore.scene().mood).toBe("ride");
    go(60);
    encore.input("move", { way: 4 });
    encore.input("run", { on: 1 });
    encore.input("fire", { on: 1 });
    go(60);
    encore.input("fire", { on: 0 });
    encore.input("hop");
    go(flightFor + 30);
    expect([...seen].sort()).toEqual([
      "bow",
      "fire",
      "fly",
      "laugh",
      "rest",
      "ride",
      "title",
    ]);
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
    const heights = (["rest", "bow", "ride"] as const).map((mood) => {
      const scene: Scene = {
        behind: false,
        blowing: false,
        got: 0,
        gotAt: -999,
        mood,
        said: 0,
        since: 0,
        stead: seated,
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
    const [rest = 0, bow = 0, ride = 0] = heights;
    expect(bow).toBeLessThan(3);
    expect(rest).toBeGreaterThan(bow + 1.5);
    expect(ride).toBeGreaterThan(bow + 1.5);
  }, 60_000);

  it("is seen from behind the little one, well off the floor, while it is ridden, and swings round after it", () => {
    const camera = new PerspectiveCamera();
    const from = createAloft();
    const hero = new Vector3(-6, 7, -160);
    const scene: Scene = {
      behind: false,
      blowing: false,
      got: 0,
      gotAt: 0,
      mood: "ride",
      said: 1,
      since: 0,
      stead: seated,
      ticks: 400,
    };
    expect(from.aim(camera, null, hero, 0.03)).toBe(false);
    expect(from.forward()).toBeNull();
    for (let t = 0; t < 90; t += 1)
      expect(from.aim(camera, scene, hero, 0.05)).toBe(true);
    expect(camera.position.y).toBeGreaterThan(5);
    expect(camera.position.distanceTo(hero)).toBeLessThan(11);
    const was = from.forward();
    const turned = {
      ...scene,
      blowing: true,
      stead: { ...seated, face: seated.face + 1.4 },
    };
    for (let t = 0; t < 90; t += 1) from.aim(camera, turned, hero, 0.05);
    expect(from.forward()?.x).not.toBeCloseTo(was?.x ?? 0, 1);
    // Up its back, between its wings.
    const climbing = { ...scene, mood: "climb" as const, ticks: 60 };
    const up = createAloft();
    for (let t = 0; t < 30; t += 1) up.aim(camera, climbing, hero, 0.05);
    expect(camera.position.y).toBeGreaterThan(hero.y);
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
