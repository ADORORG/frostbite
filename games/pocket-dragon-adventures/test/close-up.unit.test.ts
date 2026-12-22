import { type Camera, Mesh, PerspectiveCamera, type Scene } from "three";
import { describe, expect, it } from "vitest";

import { createCloseUp } from "../src/view/close-up/close-up.ts";
import { enliven } from "../src/view/close-up/fine.ts";
import { closeLooks, closeModel } from "../src/view/close-up/subjects.ts";
import type { Stage } from "../src/view/stage.ts";
import type { Find } from "../src/script/finds.ts";
import { loadLab } from "../src/view/world/lab.ts";

// The close-up's own small stage: every find has a model of its own, brought to one size and to the middle, and it swells into place, turns,
// comes nearer, and shrinks away toward the backpack.
const finds = Object.keys(closeLooks) as Find[];

describe("a find held up close", () => {
  it("is its own model, brought to its middle and to one size", async () => {
    for (const find of finds) {
      const model = await closeModel(find);
      let meshes = 0;
      model.traverse((part) => {
        if (part instanceof Mesh) meshes += 1;
      });
      expect(meshes, find).toBeGreaterThan(0);
    }
  }, 60_000);

  it("has something moving in what glows", async () => {
    const gift = (await loadLab()).get("GiftHeart")?.clone(true);
    if (gift === undefined) throw new Error("no gift");
    const before: unknown[] = [];
    gift.traverse((part) => {
      if (part instanceof Mesh) before.push(part.material);
    });
    const after: unknown[] = [];
    enliven(gift).traverse((part) => {
      if (part instanceof Mesh) after.push(part.material);
    });
    expect(after).not.toEqual(before);
  });

  it("swells into place, turns as it is told, and shrinks away as it is stashed", async () => {
    const drawn: { camera: Camera; scene: Scene }[] = [];
    const exposures: number[] = [];
    const renderer = { toneMappingExposure: 1.15 };
    const camera = new PerspectiveCamera(52, 16 / 9);
    const stage = {
      camera,
      render: (shown: { camera: Camera; scene: Scene }) => {
        drawn.push(shown);
        exposures.push(renderer.toneMappingExposure);
      },
      renderer,
    } as unknown as Stage;
    const close = createCloseUp(stage, null);
    const base = {
      find: "ember",
      near: 1,
      over: 0,
      round: 0,
      since: 3,
      stashed: 0,
    } as const;
    close.show(base, 1);
    await closeModel("ember");
    const held = () => {
      const all = drawn
        .at(-1)
        ?.scene.children.find((part) => part.children.length === 2);
      const [thing] = all?.children ?? [];
      if (thing === undefined) throw new Error("nothing is held up");
      return thing;
    };
    close.show(base, 1.1);
    const size = held().scale.x;
    close.show({ ...base, since: 0.05 }, 1.2);
    expect(held().scale.x).toBeLessThan(size);
    close.show({ ...base, near: 2 }, 1.3);
    expect(held().scale.x).toBeCloseTo(size * 2);
    close.show({ ...base, round: 1 }, 1.4);
    expect(held().children[0]?.rotation.y).toBeCloseTo(1);
    close.show({ ...base, stashed: 0.9 }, 1.5);
    expect(held().scale.x).toBeLessThan(size * 0.3);
    // Another find takes its place; on a tall screen it stands above its words.
    camera.aspect = 0.6;
    close.show({ ...base, find: "tide" }, 1.6);
    expect(held().children).toHaveLength(1);
    expect(new Set(exposures).size).toBe(1);
    expect(exposures[0]).toBeLessThan(1.15);
    expect(renderer.toneMappingExposure).toBe(1.15);
  });
});
