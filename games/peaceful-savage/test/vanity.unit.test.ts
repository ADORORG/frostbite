import {
  Box3,
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  Vector3,
} from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { describe, expect, it, vi } from "vitest";

import { mirrors } from "../src/rules/collect.ts";
import { places, walls } from "../src/rules/layout.ts";
import { drawnOnce } from "../src/view/rehearsal.ts";
import { buildGathered } from "../src/view/world/gather.ts";
import { hung } from "../src/view/world/hung.ts";
import { shapesOf } from "../src/view/world/modelled.ts";
import { moon, vanity } from "../src/view/world/vanity.ts";
import { glowing } from "../src/view/palette.ts";
import { led } from "./support/states.ts";

const made = () => {
  const accent = glowing("#ffffff");
  const prop = vanity({
    accent,
    body: accent,
    size: [0.9, 0.8, 0.45],
    tone: { value: 1 },
  });
  const [whole, ...scents] = prop.parts;
  if (whole === undefined || prop.opens === undefined)
    throw new Error("no vanity");
  return { opens: prop.opens, scents, whole };
};
const reaches = (name: string): Box3 => {
  const all = new Box3();
  for (const [, shape] of shapesOf(name)) {
    shape.computeBoundingBox();
    if (shape.boundingBox !== null) all.union(shape.boundingBox);
  }
  return all;
};

describe("the vanity", () => {
  it("stands on the floor against its wall, in the place the plan keeps for it", () => {
    const { max, min } = reaches("vanity");
    const kept = walls.find(
      ({ x0, x1, z0, z1 }) =>
        x0 < moon.stand.x &&
        x1 > moon.stand.x &&
        z0 < moon.stand.z &&
        z1 > moon.stand.z,
    );
    if (kept === undefined) throw new Error("nothing keeps its place");
    // It faces the room, so its width runs along the wall.
    expect(max.x - min.x).toBeLessThan((kept.z1 - kept.z0) / 1_000);
    expect(max.z - min.z).toBeLessThan((kept.x1 - kept.x0) / 1_000);
    expect(min.y).toBeGreaterThan(-0.001);
    expect(min.y).toBeLessThan(0.004);
    expect(moon.at.x * 1_000).toBeGreaterThan(kept.x0);
  });

  it("is tidied: its bottles go to a row on the wood, its drawer out and home, and its lights come up", () => {
    const { opens, scents, whole } = made();
    const top = reaches("vanity");
    const board = shapesOf("vanity").get("board");
    board?.computeBoundingBox();
    const wood = board?.boundingBox ?? top;
    const drawers = whole.children.filter(({ name }) =>
      name.startsWith("drawer"),
    );
    expect(drawers.length).toBeGreaterThan(1);
    const bright = (): number =>
      whole.children.flatMap((part) =>
        part.name === "pearl"
          ? [
              ((part as Mesh).material as MeshStandardMaterial)
                .emissiveIntensity,
            ]
          : [],
      )[0] ?? 0;
    opens(0, 0, []);
    const before = scents.map(({ position }) => position.clone());
    const dim = bright();
    let out = 0;
    for (let much = 0; much <= 1; much += 0.05) {
      opens(much, 0, []);
      out = Math.max(out, ...drawers.map(({ position }) => position.z));
      for (const { position } of scents) {
        expect(position.x).toBeGreaterThan(wood.min.x);
        expect(position.x).toBeLessThan(wood.max.x);
        expect(Math.abs(position.z)).toBeLessThan(wood.max.z);
        expect(Math.abs(position.y - wood.max.y)).toBeLessThan(0.012);
      }
    }
    opens(1, 0, []);
    expect(out).toBeGreaterThan(0.08);
    for (const { position } of drawers) expect(position.z).toBeCloseTo(0);
    const row = scents.map(({ position }) => position.z);
    expect(Math.max(...row) - Math.min(...row)).toBeLessThan(0.02);
    scents.forEach(({ position }, k) =>
      expect(position.distanceTo(before[k] ?? position)).toBeGreaterThan(0.05),
    );
    expect(bright()).toBeGreaterThan(dim + 1);
    // None of them in another.
    for (let k = 1; k < scents.length; k += 1)
      expect(
        (scents[k]?.position.x ?? 0) - (scents[k - 1]?.position.x ?? 0),
      ).toBeGreaterThan(0.062);
  });
});

describe("the looking glasses", () => {
  const { group, update } = buildGathered(64);
  const showing = (x: number, z: number): Vector3[] => {
    update(led({ x, z }), false, 1);
    const seen: Vector3[] = [];
    group.traverse((one) => {
      if (one instanceof Reflector && one.visible)
        seen.push(one.getWorldPosition(new Vector3()));
    });
    return seen;
  };

  it("show the room to whoever stands before them, and only ever one at a time", () => {
    const [round, ...more] = showing(moon.stand.x + 700, moon.stand.z);
    expect(more).toEqual([]);
    expect(round?.distanceTo(moon.at)).toBeLessThan(0.02);
    for (const { id, x, z } of mirrors) {
      const seen = showing(x, z);
      expect(seen).toHaveLength(1);
      const wall = hung[id];
      if (wall !== undefined) {
        expect(seen[0]?.x).toBeCloseTo(wall.x);
        expect(seen[0]?.z).toBeCloseTo(wall.z);
      }
    }
    for (let x = 3_600; x < 11_000; x += 900)
      for (let z = 7_600; z < 12_800; z += 800)
        expect(showing(x, z).length).toBeLessThan(2);
    expect(showing(places.tree.x, places.tree.z - 1_000).length).toBeLessThan(
      2,
    );
  });

  it("draw nothing while everything is drawn once before play, and are themselves again after", () => {
    const again = vi.fn();
    const glass = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    glass.onBeforeRender = again;
    glass.visible = false;
    const plain = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    const scene = new Group().add(glass, plain);
    const seen: boolean[] = [];
    const draw = () => {
      scene.traverse((one) => {
        seen.push(one.visible);
        (one.onBeforeRender as () => void)();
      });
    };
    drawnOnce(scene, draw);
    expect(seen).toEqual([true, true, true]);
    expect(again).not.toHaveBeenCalled();
    expect(glass.visible).toBe(false);
    draw();
    expect(again).toHaveBeenCalledTimes(1);
    expect(Object.hasOwn(plain, "onBeforeRender")).toBe(false);
    expect(() =>
      drawnOnce(scene, () => {
        throw new Error("lost");
      }),
    ).toThrow("lost");
    expect(glass.onBeforeRender).toBe(again);
  });
});
