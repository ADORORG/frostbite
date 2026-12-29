// @vitest-environment jsdom
import {
  Group,
  type Object3D,
  PerspectiveCamera,
  PointLight,
  Scene,
} from "three";
import { describe, expect, it, vi } from "vitest";

import {
  createBooth,
  type Shooting,
  speaksFirst,
} from "../src/view/portrait.ts";
import { qualityAt } from "../src/view/quality.ts";
import { createShow } from "../src/view/show.ts";
import { createStreetSet } from "../src/view/scenes/street-set.ts";
import { createWarmer, type Readying } from "../src/view/warm.ts";
import { installFakeCanvas } from "./support/fake-canvas.ts";

// What keeps the picture from stopping: places made ready ahead of time, a little a frame, and as many lights wherever the player goes; and
// the faces taken for the speaking box.

const lightsIn = (scene: Object3D): number => {
  let many = 0;
  scene.traverseVisible((one) => {
    if (one instanceof PointLight) many += 1;
  });
  return many;
};

// A renderer that makes and draws nothing, and remembers what was on for each picture asked of it.
function pretend() {
  const drawn: { readonly lights: number; readonly things: number }[] = [];
  let target: Parameters<Shooting["setRenderTarget"]>[0] = null;
  const shaders: Object3D[] = [];
  const targets = new Set<number>();
  const renderer: Readying & Shooting = {
    compileAsync: (object) => {
      shaders.push(object);
      return Promise.resolve(object);
    },
    // (Whatever was on before is nothing: the screen itself.)
    getRenderTarget: () => null,
    readRenderTargetPixels: (_target, _x, _y, _w, _h, into) => {
      if (into instanceof Uint16Array) into.fill(14_336);
    },
    render: (scene, camera) => {
      let things = 0;
      scene.traverseVisible((one) => {
        if (one.layers.test(camera.layers)) things += 1;
      });
      drawn.push({ lights: lightsIn(scene), things });
    },
    setRenderTarget: (next) => {
      target = next;
      if (target !== null) targets.add(target.width);
    },
    shadowMap: Object.assign(Object.create(null), { autoUpdate: true }),
  };
  return { drawn, renderer, shaders, targets };
}

describe("getting ready ahead of time", () => {
  it("asks for every shader, then draws everything once with the gate's lights left out, and puts everything back", async () => {
    installFakeCanvas(window);
    const scene = new Scene();
    const camera = new PerspectiveCamera();
    const show = createShow(scene, camera, qualityAt(1));
    show.set({ kind: "opening", started: 0 });
    show.frame(1 / 30, 5, 0);
    const before = lightsIn(scene);
    const { drawn, renderer, shaders } = pretend();
    for (let n = 0; n < 4_000 && (n < 20 || drawn.length < 40); n += 1) {
      show.warm(renderer);
      await Promise.resolve();
    }
    expect(shaders.length).toBeGreaterThan(40);
    expect(drawn.length).toBeGreaterThanOrEqual(40);
    expect(lightsIn(scene)).toBe(before);
    expect(camera.layers.mask).toBe(1);
    // Nothing is left on the layer things are made ready on.
    scene.traverse((one) => {
      if (!("isLight" in one)) expect(one.layers.mask).toBe(1);
    });
  }, 60_000);

  it("goes round by round, and says when it is done", async () => {
    const scene = new Scene();
    const [one, two] = [new Group(), new Group()];
    scene.add(one, two);
    const warmer = createWarmer(
      scene,
      new PerspectiveCamera(),
      [
        { places: () => [one], without: [] },
        { places: () => [two], without: [one] },
      ],
      0,
    );
    const { renderer } = pretend();
    let steps = 0;
    while (warmer.step(renderer, 5) && steps < 50) {
      steps += 1;
      await Promise.resolve();
    }
    expect(steps).toBe(2);
    expect(one.visible).toBe(true);
  });

  it("keeps the street lamps' light in the scene at every hour, so walking by one never makes the surfaces ready again", () => {
    const { lamps, update } = createStreetSet();
    for (const [x, z] of [
      [0, 0],
      [40, 12],
      [300, 300],
    ] as const) {
      update(3, x, z, new Group().position);
      for (const lamp of lamps) expect(lamp.visible).toBe(true);
    }
  });
});

describe("a face for the speaking box", () => {
  it("is taken once for each wrestler, and drawn again from what was kept", () => {
    installFakeCanvas(window);
    vi.stubGlobal(
      "ImageData",
      class {
        readonly data: Uint8ClampedArray;
        constructor(
          readonly width: number,
          readonly height: number,
        ) {
          this.data = new Uint8ClampedArray(width * height * 4);
        }
      },
    );
    const booth = createBooth(qualityAt(0), null);
    const { drawn, renderer, targets } = pretend();
    const canvas = document.createElement("canvas");
    // Whoever speaks first can have it taken ahead of time.
    booth.sit(renderer, speaksFirst);
    booth.take(renderer, speaksFirst, canvas);
    booth.take(renderer, speaksFirst, canvas);
    expect(speaksFirst).toBe(256);
    expect(drawn).toHaveLength(1);
    expect([...targets]).toEqual([160]);
    // As many lights as everywhere else.
    expect(drawn[0]?.lights).toBe(2);
    booth.take(renderer, 9_999, canvas);
    expect(drawn).toHaveLength(1);
    vi.unstubAllGlobals();
  });
});
