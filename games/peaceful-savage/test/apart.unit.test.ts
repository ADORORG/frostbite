// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { PlayState } from "../src/rules/types.ts";
import {
  clueFinds,
  type Find,
  madeFinds,
  photoFinds,
  relicFinds,
} from "../src/script/finds.ts";
import { promptCards } from "../src/script/deck.ts";
import type { Apart } from "../src/view/apart.ts";
import { type FilmId, films } from "../src/view/films/films.ts";
import { drawing } from "./support/pen.ts";
import { led } from "./support/states.ts";
import { beginMoment } from "../src/rules/moment.ts";

// A stand-in for three's WebGL renderer: it notes which scene it is asked to draw, how many lights that has, and where the camera is.
const made = vi.hoisted(() => ({
  drawn: [] as {
    at: number[];
    fov: number;
    lights: number;
    scene: object;
    seen: string[];
  }[],
}));
vi.mock("three", async (importOriginal) => {
  const three = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    domElement = document.createElement("canvas");
    outputColorSpace = "";
    shadowMap = { enabled: false, type: 0 };
    toneMapping = 0;
    toneMappingExposure = 1;
    clear(): void {}
    compileAsync(): Promise<void> {
      return Promise.resolve();
    }
    getClearAlpha = (): number => 1;
    getClearColor = <T>(colour: T): T => colour;
    getPixelRatio = (): number => 1;
    getRenderTarget = (): null => null;
    readRenderTargetPixels(): void {}
    render(
      scene: InstanceType<typeof three.Object3D>,
      camera: InstanceType<typeof three.PerspectiveCamera>,
    ): void {
      let lights = 0;
      const seen: string[] = [];
      scene.traverseVisible((one) => {
        if (one instanceof three.Light) lights += 1;
        if (one.name !== "") seen.push(one.name);
      });
      made.drawn.push({
        at: camera.position.toArray(),
        fov: camera.fov,
        lights,
        scene,
        seen,
      });
    }
    setClearAlpha(): void {}
    setClearColor(): void {}
    setPixelRatio(): void {}
    setRenderTarget(): void {}
    setSize(): void {}
  }
  return { ...three, WebGLRenderer: FakeRenderer };
});

const { createDepthView } = await import("../src/view/view.ts");
type View = NonNullable<ReturnType<typeof createDepthView>>;

class FakeContext {}
let view: View;
let clock = 0;
const canvas = (): HTMLCanvasElement =>
  ({
    clientHeight: 540,
    clientWidth: 960,
    getContext: () => new FakeContext(),
  }) as unknown as HTMLCanvasElement;
const show = (apart: Apart | null, state: PlayState): void => {
  clock += 50;
  view.show({ alpha: 1, apart, previous: state, select: "kai", state });
};
const last = () => {
  const one = made.drawn.at(-1);
  if (one === undefined) throw new Error("nothing drawn");
  return one;
};
const held = (find: Find, over: object = {}): Apart => ({
  close: { find, near: 1, over: 0, round: 0, since: 2, stashed: 0, ...over },
  kind: "close",
});

beforeAll(async () => {
  drawing();
  vi.stubGlobal("WebGL2RenderingContext", FakeContext);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const one = createDepthView(canvas(), 1, () => clock);
  if (one === null) throw new Error("the view was not made");
  view = one;
  await view.ready;
}, 120_000);
beforeEach(() => {
  made.drawn.length = 0;
});

describe("what is seen in place of the run while it stands still", () => {
  const state = led({
    party: ["zora", "heerah", "ali"],
    sparky: true,
    tick: 900,
    touchedTree: true,
  });

  it("is the thing held up, on a stage of its own, and the world again afterwards", () => {
    show(null, state);
    const world = last();
    const finds: readonly Find[] = [
      "deck",
      "jacket",
      "thread",
      ...clueFinds,
      ...madeFinds,
      ...photoFinds,
      ...relicFinds,
      ...promptCards.map((_, k) => `prompt${k}` as const),
    ];
    const lights = new Set<number>();
    for (const find of finds) {
      show(held(find), state);
      const close = last();
      expect(close.scene, find).not.toBe(world.scene);
      lights.add(close.lights);
      // As it comes, looked at closely, and on its way into the backpack.
      show(held(find, { near: 2, over: 0.4, round: 2, since: 0.1 }), state);
      show(held(find, { stashed: 0.7 }), state);
    }
    for (const relic of relicFinds)
      for (const since of [0, 2, 5, 8]) {
        show({ kind: "play", played: { relic, since } }, state);
        expect(last().scene).not.toBe(world.scene);
        lights.add(last().lights);
      }
    // One number of lights, always: another would have every shader built again, and hold the page still.
    expect(lights.size).toBe(1);
    show(null, state);
    expect(last().scene).toBe(world.scene);
    expect(last().lights).toBe(world.lights);
    expect(made.drawn).toHaveLength(
      finds.length * 3 + relicFinds.length * 4 + 2,
    );
  });

  it("is a film in the family's own world, shot by its own camera, and lit by as many lights as ever", () => {
    show(null, state);
    const world = last();
    for (const id of Object.keys(films) as FilmId[]) {
      const during = id === "grow" ? beginMoment(state, "hologram") : state;
      let moved = 0;
      let before = last().at;
      for (let since = 0; since < films[id].lasts; since += 0.25) {
        show(
          { film: { by: "kai", id, since, suit: "light" }, kind: "film" },
          during,
        );
        const now = last();
        expect(now.scene, id).toBe(world.scene);
        expect(now.lights, id).toBe(world.lights);
        const told = films[id].shoot;
        expect(told, id).toBeTypeOf("function");
        if (now.at.some((n, axis) => Math.abs(n - (before[axis] ?? 0)) > 1e-4))
          moved += 1;
        before = now.at;
      }
      expect(moved, id).toBeGreaterThan(3);
    }
    // The run is seen from behind its lead again, wherever a film left the camera.
    for (let k = 0; k < 40; k += 1) show(null, state);
    const [x = 0, , z = 0] = last().at;
    expect(Math.hypot(x - state.x / 1_000, z - state.z / 1_000)).toBeLessThan(
      5,
    );
  });

  it("has everyone who is in it, and nobody who is not", () => {
    const people = (): string[] =>
      last()
        .seen.filter((name) => /^(ali|heerah|kai|zora)$/.test(name))
        .sort();
    show({ film: { id: "jackets", since: 1 }, kind: "film" }, state);
    expect(people()).toEqual(["heerah"]);
    show({ film: { id: "jackets", since: 9.5 }, kind: "film" }, state);
    expect(people()).toEqual(["ali", "heerah", "kai", "zora"]);
  });

  it("is a small picture for the backpack", () => {
    for (const find of ["mccoy", "clue1", "deck"] as const)
      expect(view.picture(find, 132)).not.toBeNull();
  });

  it("keeps the great snake up once it has risen, and the ancestors home once they have come", () => {
    const finale = beginMoment({ ...state, jackets: true }, "finale");
    show({ film: { id: "snake", since: 13 }, kind: "film" }, finale);
    show(null, finale);
    const lit: PlayState = {
      ...state,
      cause: "lit",
      ended: true,
      jackets: true,
    };
    show({ film: { id: "ancestors", since: 11.9 }, kind: "film" }, lit);
    for (let k = 0; k < 30; k += 1) show(null, lit);
    expect(last().seen.length).toBeGreaterThan(0);
  });
});
