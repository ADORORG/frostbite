import {
  Box3,
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
} from "three";
import { describe, expect, it } from "vitest";

import { fuse, shadeOnlyBig } from "../src/view/world/fuse.ts";

const stone = new MeshBasicMaterial();
const wood = new MeshBasicMaterial();
const cube = new BoxGeometry(1, 1, 1);
const placed = (x: number, material = stone): Mesh => {
  const mesh = new Mesh(cube, material);
  mesh.position.x = x;
  return mesh;
};

describe("what stands still, joined", () => {
  it("becomes one of each stuff, just where its parts stood, and leaves the rest alone", () => {
    const root = new Group();
    root.position.set(5, 0, 0);
    const inner = new Group();
    inner.position.z = 2;
    inner.add(placed(3), placed(-3));
    const glass = placed(9, new MeshBasicMaterial({ transparent: true }));
    const named = placed(4);
    named.name = "door";
    const shaded = placed(-4);
    shaded.castShadow = true;
    const turned = placed(6);
    turned.scale.x = -1;
    root.add(placed(0), inner, placed(1, wood), placed(2, wood), glass, named);
    root.add(shaded, turned);
    const before = new Box3().setFromObject(root);
    fuse(root);
    const meshes: Mesh[] = [];
    root.traverse((part) => {
      if (part instanceof Mesh) meshes.push(part);
    });
    // Three of stone and two of wood are now one each; the glass, the door, what casts a shadow alone and what is mirrored stay as they were.
    expect(meshes).toHaveLength(6);
    for (const one of [glass, named, shaded, turned])
      expect(meshes).toContain(one);
    const after = new Box3().setFromObject(root);
    expect(after.min.distanceTo(before.min)).toBeLessThan(1e-6);
    expect(after.max.distanceTo(before.max)).toBeLessThan(1e-6);
    const joined = meshes.filter((one) => one.material === stone).at(-1);
    expect(joined?.geometry.getAttribute("position").count).toBe(24 * 3);
  });

  it("casts a shadow only where it is big enough for it to be missed", () => {
    const root = new Group();
    root.scale.setScalar(0.5);
    const [small, big] = [0.15, 0.3].map((radius) => {
      const ball = new Mesh(new SphereGeometry(radius), stone);
      ball.castShadow = true;
      root.add(ball);
      return ball;
    });
    shadeOnlyBig(root);
    expect(small?.castShadow).toBe(false);
    expect(big?.castShadow).toBe(true);
  });
});
