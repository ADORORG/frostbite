import { Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { buildBeast } from "../src/view/beast/rig.ts";
import { mawOf } from "../src/view/beast/maw.ts";
import { dragons } from "../src/view/dragons/catalog.ts";
import { type DragonModel, loadDragon } from "../src/view/dragons/load.ts";
import { createFlame } from "../src/view/fx/flame.ts";

// The dragon's fire comes out of its mouth, whichever dragon it is.
const models = new Map<string, DragonModel>();
beforeAll(async () => {
  for (const { id } of dragons) models.set(id, await loadDragon(id));
}, 60_000);

describe("the mouth", () => {
  it("is between the lips of every dragon: at the front of its face, in the middle, below its eyes", () => {
    for (const { id } of dragons) {
      const model = models.get(id);
      if (model === undefined) throw new Error(`no ${id}`);
      const rig = buildBeast(model, id, "hero", 1, "street");
      rig.root.updateMatrixWorld(true);
      const [mouth, way, head] = [new Vector3(), new Vector3(), new Vector3()];
      mawOf(rig)(mouth, way);
      rig.bones.head.getWorldPosition(head);
      expect(Math.abs(mouth.x), id).toBeLessThan(0.02);
      expect(mouth.z - head.z, id).toBeGreaterThan(0.05);
      expect(way.z, id).toBeGreaterThan(0.9);
      const eye = rig.bones.eyeL.getWorldPosition(new Vector3());
      expect(mouth.y, id).toBeLessThan(eye.y);
      rig.dispose();
    }
  });
});

describe("the flame", () => {
  it("shoots out while it is blown and is swallowed back after", () => {
    const flame = createFlame();
    const [mouth, way] = [new Vector3(1, 0.6, 2), new Vector3(0, 0, -1)];
    flame.rest(1 / 30);
    expect(flame.mesh.visible).toBe(false);
    for (let k = 0; k < 10; k += 1) {
      flame.blow(mouth, way, k / 30);
      flame.rest(1 / 30);
    }
    expect(flame.mesh.visible).toBe(true);
    expect(flame.mesh.position.distanceTo(mouth)).toBeLessThan(0.1);
    const tip = new Vector3(0, 0, 1).applyQuaternion(flame.mesh.quaternion);
    expect(tip.distanceTo(way)).toBeLessThan(1e-3);
    for (let k = 0; k < 30; k += 1) flame.rest(1 / 30);
    expect(flame.mesh.visible).toBe(false);
  });
});
