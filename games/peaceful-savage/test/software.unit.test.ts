import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
} from "three";
import { describe, expect, it } from "vitest";

import { assemble } from "../src/view/assemble.ts";
import {
  createSight,
  dropInk,
  softwareTriangles,
  thinInstances,
} from "../src/view/software.ts";
import { softwareQuality, type Stage } from "../src/view/stage.ts";
import { inked, inkMaterial } from "../src/view/toon.ts";

const cube = new BoxGeometry(1, 1, 1);
const many = (count: number): InstancedMesh =>
  new InstancedMesh(cube, new MeshBasicMaterial(), count);

describe("a picture drawn in software", () => {
  it("thins the instances to a budget of triangles, each kind keeping its share", () => {
    const group = new Group();
    const grass = many(1000);
    const coils = many(300);
    const one = many(1);
    group.add(grass, coils, one);
    // A cube is 12 triangles: 1,301 of them are 15,612.
    expect(thinInstances(group, 100_000)).toBe(15_612);
    expect(grass.count).toBe(1000);
    const kept = thinInstances(group, 1_200);
    expect(kept).toBeLessThanOrEqual(1_212);
    expect(grass.count).toBe(77);
    expect(coils.count).toBe(23);
    // Nothing goes missing altogether.
    expect(one.count).toBe(1);
  });

  it("leaves out the ink lines, and nothing else", () => {
    const group = new Group();
    const body = new Mesh(cube, new MeshBasicMaterial());
    const line = inked(body, 0.04);
    const shell = new Mesh(cube, inkMaterial(0.02));
    group.add(body, shell);
    expect(dropInk(group)).toBe(2);
    expect(line.visible).toBe(false);
    expect(shell.visible).toBe(false);
    expect(body.visible).toBe(true);
  });

  it("draws small things only near the camera, landmarks however far, and brings everything in a few at a time", () => {
    const scene = new Scene();
    const near = new Mesh(cube, new MeshBasicMaterial());
    const far = new Mesh(cube, new MeshBasicMaterial());
    far.position.set(0, 0, -60);
    const hill = new Mesh(cube, new MeshBasicMaterial());
    hill.scale.setScalar(20);
    hill.position.set(0, 0, -80);
    const flowers = many(4);
    flowers.position.set(0, 0, -70);
    scene.add(near, far, hill, flowers);
    scene.updateMatrixWorld();
    const camera = new PerspectiveCamera();
    const sight = createSight(scene, 24, 2);
    // The first frame brings two parts in (one of them too far to draw).
    expect(sight(camera)).toBe(3);
    expect(near.layers.test(camera.layers)).toBe(true);
    expect(hill.layers.test(camera.layers)).toBe(false);
    // Then everything that is near enough, or big enough.
    expect(sight(camera)).toBe(2);
    expect(far.layers.test(camera.layers)).toBe(false);
    expect(hill.layers.test(camera.layers)).toBe(true);
    expect(flowers.layers.test(camera.layers)).toBe(false);
    // Moving parts are seen where they go.
    camera.position.set(0, 0, -62);
    camera.updateMatrixWorld();
    expect(sight(camera)).toBe(1);
    expect(far.layers.test(camera.layers)).toBe(true);
    expect(near.layers.test(camera.layers)).toBe(false);
    expect(createSight(scene, 24)(camera)).toBe(1);
  });

  it("makes the world and the family a part at a time, then lightens them, before anything is drawn", async () => {
    const scene = new Scene();
    let prepared = false;
    const stage = {
      quality: softwareQuality,
      scene,
      software: true,
      prepare: () => {
        prepared = true;
        return Promise.resolve();
      },
    } as unknown as Stage;
    const parts = await assemble(stage);
    expect(prepared).toBe(true);
    expect(scene.children).toContain(parts.world.group);
    expect(scene.children).toContain(parts.family.group);
    let instanced = 0;
    let inks = 0;
    scene.traverse((part) => {
      if (part instanceof InstancedMesh) {
        const corners =
          part.geometry.index?.count ??
          part.geometry.getAttribute("position").count;
        instanced += (corners / 3) * part.count;
      }
      if (
        part instanceof Mesh &&
        part.visible &&
        String(part.material.customProgramCacheKey?.()).startsWith("savage-ink")
      )
        inks += 1;
    });
    expect(instanced).toBeLessThanOrEqual(softwareTriangles * 1.05);
    expect(inks).toBe(0);
    const camera = new PerspectiveCamera();
    camera.position.copy(new Vector3(0, 2, -10));
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    parts.sight(camera);
  }, 60_000);
});
