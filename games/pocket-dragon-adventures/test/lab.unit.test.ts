import { InstancedMesh, Matrix4, Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { lookNamed } from "../src/view/treasures/looks.ts";
import { createTube } from "../src/view/world/bubbling.ts";
import { buildIncubator } from "../src/view/world/incubator.ts";
import { labLook, loadLab } from "../src/view/world/lab.ts";

// The old incubator, and the bubbles that go up its tubes.
describe("a tube of green", () => {
  it("sends bubbles up inside the glass, swelling, over and over, faster the harder it is driven", () => {
    const tube = createTube(0.1, 0.7, 12, 3);
    const bubbles = tube.group.children.find(
      (part) => part instanceof InstancedMesh,
    );
    if (!(bubbles instanceof InstancedMesh)) throw new Error("no bubbles");
    const matrix = new Matrix4();
    const at = new Vector3();
    const height = (k: number): number => {
      bubbles.getMatrixAt(k, matrix);
      at.setFromMatrixPosition(matrix);
      expect(Math.hypot(at.x, at.z)).toBeLessThan(0.11);
      expect(at.y).toBeGreaterThan(0);
      expect(at.y).toBeLessThan(0.7);
      return at.y;
    };
    const climbed = (vigour: number, from: number): number => {
      let risen = 0;
      tube.update(from, vigour);
      for (let t = 1; t <= 40; t += 1) {
        const before = height(4);
        tube.update(from + t * 0.05, vigour);
        risen += Math.max(0, height(4) - before);
      }
      return risen;
    };
    const slow = climbed(0, 1);
    expect(slow).toBeGreaterThan(0.05);
    expect(climbed(1, 20)).toBeGreaterThan(slow * 1.5);
  });
});

describe("the incubator", () => {
  it("is put together from its model, its dome a piece of its own, and shakes hardest while the eggs hatch", async () => {
    const models = await loadLab();
    for (const name of ["Incubator", "DomeBits", "Screen", "Porthole"])
      expect(models.has(name)).toBe(true);
    const incubator = buildIncubator();
    await loadLab();
    await Promise.resolve();
    expect(incubator.dome.children.length).toBeGreaterThan(0);
    const [body] = incubator.group.children;
    const shaken = (hatching: number): number => {
      let most = 0;
      for (let t = 0; t < 60; t += 1) {
        incubator.update(t / 30, hatching);
        most = Math.max(most, Math.abs(body?.position.x ?? 0));
      }
      return most;
    };
    expect(shaken(1)).toBeGreaterThan(shaken(0) * 4);
    let meshes = 0;
    incubator.group.traverse((part) => {
      if (part instanceof Mesh) meshes += 1;
    });
    expect(meshes).toBeGreaterThan(10);
  });

  it("is made of stuff of its own, each kind told apart from every other", () => {
    expect(labLook("LB_Old")).toBe(labLook("LB_Old"));
    expect(labLook("LB_Nothing")).toBeNull();
    const keys = ["LB_Old", "LB_Dark", "LB_Glow", "LB_Rubber"].map((name) =>
      labLook(name)?.customProgramCacheKey(),
    );
    expect(new Set(keys).size).toBeGreaterThan(2);
    expect(lookNamed("JW_Gold")?.customProgramCacheKey()).not.toBe(
      lookNamed("JW_Pearl")?.customProgramCacheKey(),
    );
  });
});
