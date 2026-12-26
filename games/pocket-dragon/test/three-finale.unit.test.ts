import { Matrix4, Mesh, MeshBasicMaterial, type InstancedMesh } from "three";
import { describe, expect, it } from "vitest";

import { defu } from "../src/rules/woods/base-map.ts";
import { sceneTicks } from "../src/rules/woods/scenes.ts";
import type { WoodsState } from "../src/rules/woods/types.ts";
import { giantSpot, hatchlingCount } from "../src/screen/finale.ts";
import { colour } from "../src/screen/palette.ts";
import { makeDragon, glitchyLook } from "../src/three/dragon.ts";
import { makeParty } from "../src/three/effects.ts";
import { giantSize, mouthOf, tigerSize } from "../src/three/finale-end.ts";
import { makeFinale, showFinale } from "../src/three/finale.ts";
import { makeHatchlings, placeHatchlings } from "../src/three/hatchlings.ts";
import { makeDefu } from "../src/three/people.ts";
import { makeRocket } from "../src/three/rocket.ts";
import { buildWorld } from "../src/three/world.ts";
import { baseOf, inLair } from "./support/woods-outside.ts";

// The finale in three dimensions, seen through its models' places (no WebGL is needed for that).
const start = 9_000;
const at = (share: number | null): WoodsState =>
  share === null
    ? inLair()
    : inLair(
        { lairStart: 1_000 },
        {
          finishTick: start,
          outcome: "defused",
          scene: share > 1 ? null : { id: "peace", start },
          tick: start + Math.round(Math.min(1, share) * sceneTicks.peace),
        },
      );
function setUp() {
  const rocket = makeRocket();
  const things = { defu: makeDefu(), party: makeParty(), rocket };
  const finale = makeFinale(rocket);
  const show = (share: number | null) =>
    showFinale(finale, at(share), things, 1.5);
  return { finale, show, things };
}
const matrix = new Matrix4();
const shown = (mesh: InstancedMesh): number => {
  let seen = 0;
  for (let one = 0; one < mesh.count; one += 1) {
    mesh.getMatrixAt(one, matrix);
    if (Math.abs(matrix.determinant()) > 1e-12) seen += 1;
  }
  return seen;
};

describe("the finale in three dimensions", () => {
  it("shows nothing of itself before the rocket is defused, and leaves the rocket and DeFu as they are", () => {
    const { finale, show, things } = setUp();
    show(0.7);
    show(null);
    expect(finale.roots.every((root) => !root.visible)).toBe(true);
    expect(things.rocket.glass.visible).toBe(true);
    expect(finale.soot.opacity).toBe(0);
    expect(things.defu.root.visible).toBe(true);
    expect(things.defu.root.position.toArray()).toEqual([
      defu.x + 0.5,
      0.4,
      defu.y + 0.5,
    ]);
  });

  it("casts no shadow of its own from the soot over the rocket, which is clear until the fire", () => {
    const { finale, things } = setUp();
    const soot = things.rocket.body.children.find(
      (child) => child instanceof Mesh && child.material === finale.soot,
    );
    expect(soot?.castShadow).toBe(false);
  });

  it("pours out the eggs with the glass gone, then hatches them into hatchlings that run, merge and are gone", () => {
    const { finale, show } = setUp();
    show(0.24);
    expect(finale.eggs.bodies.visible).toBe(true);
    expect(shown(finale.eggs.bodies)).toBe(hatchlingCount);
    const [body] = finale.hatchlings.parts;
    if (body === undefined) throw new Error("a hatchling has a body");
    expect(shown(body)).toBe(0);
    show(0.42);
    expect(shown(finale.eggs.bodies)).toBe(0);
    expect(shown(body)).toBe(hatchlingCount);
    show(0.3);
    expect(shown(finale.shells)).toBeGreaterThan(0);
    show(0.62);
    expect(shown(body)).toBe(0);
  });

  it("grows the giant in the glow, and breathes its fire on the rocket, which chars, flames, topples and smokes", () => {
    const { finale, show, things } = setUp();
    show(0.58);
    expect(finale.glow.visible).toBe(true);
    expect(finale.giant.root.visible).toBe(true);
    expect(finale.giant.root.scale.x).toBeLessThan(giantSize);
    show(0.7);
    expect(finale.glow.visible).toBe(false);
    expect(finale.giant.root.scale.x).toBe(giantSize);
    expect(finale.fire.count).toBe(40);
    expect(finale.flames.count).toBe(14);
    expect(finale.soot.opacity).toBeGreaterThan(0);
    expect(things.rocket.root.rotation.z).toBe(0);
    expect(things.rocket.glass.visible).toBe(false);
    show(0.78);
    expect(finale.fire.count).toBe(0);
    expect(things.rocket.root.rotation.z).toBeCloseTo(1.35);
    expect(
      things.party.smoke.every((puff) => puff.visible && puff.position.y > 0.7),
    ).toBe(true);
    show(1);
    expect(finale.flames.count).toBe(0);
    expect(things.party.smoke.every((puff) => puff.scale.x === 0)).toBe(true);
    const mouth = mouthOf({ breath: 1, facing: 0, grown: 1 });
    expect(mouth).toEqual({
      lift: 0.58 * giantSize,
      x: giantSpot.x,
      y: giantSpot.y + 0.33 * giantSize,
    });
  });

  it("brings DeFu's striped tiger dragon, carries her up and away, and keeps the giant facing the camera at the end", () => {
    const { finale, show, things } = setUp();
    const plain = makeDragon(glitchyLook);
    expect(finale.tiger.body.children.length).toBeGreaterThan(
      plain.body.children.length,
    );
    expect(finale.tiger.root.scale.x).toBe(tigerSize);
    show(0.7);
    expect(finale.tiger.root.visible).toBe(false);
    show(0.86);
    expect(finale.tiger.root.visible).toBe(true);
    const tiger = finale.tiger.root.position;
    const her = things.defu.root.position;
    expect(her.x).toBeCloseTo(tiger.x);
    expect(her.y).toBeGreaterThan(tiger.y);
    show(0.95);
    expect(finale.tiger.root.position.y).toBeGreaterThan(5);
    show(1.5);
    expect(finale.tiger.root.visible).toBe(false);
    expect(things.defu.root.visible).toBe(false);
    expect(finale.giant.root.visible).toBe(true);
    expect(finale.giant.root.rotation.y).toBe(0);
  });

  it("puts hatchlings where they are told and hides those that are not there", () => {
    const hatchlings = makeHatchlings(2);
    placeHatchlings(hatchlings, [
      { facing: 0, lift: 0, size: 1, stride: 0, x: 3, y: 4 },
      null,
    ]);
    const [body] = hatchlings.parts;
    if (body === undefined) throw new Error("a hatchling has a body");
    expect(shown(body)).toBe(1);
    body.getMatrixAt(0, matrix);
    expect(matrix.elements[12]).toBeCloseTo(3);
    expect(matrix.elements[14]).toBeCloseTo(4);
  });

  it("puts out DeFu's laser in three dimensions once the rocket is defused", () => {
    const world = buildWorld();
    const beam = world.scene.children.find(
      (child) =>
        child.children.length === 2 &&
        child.children[0] instanceof Mesh &&
        child.children[0].material instanceof MeshBasicMaterial &&
        child.children[0].material.color.getHexString() ===
          colour.fireHot.slice(1),
    );
    if (beam === undefined) throw new Error("the hall has DeFu's laser");
    const burning = inLair(
      { lairStart: 0, laser: { horizontal: true, line: 5 } },
      { tick: 290 },
    );
    world.show(burning, baseOf(burning), 1, 0.016);
    expect(beam.visible).toBe(true);
    const defused: WoodsState = { ...burning, outcome: "defused" };
    world.show(defused, baseOf(defused), 1, 0.016);
    expect(beam.visible).toBe(false);
  });

  it("is shown by the woods' world, with the camera on its own path", () => {
    const world = buildWorld();
    const state = at(0.5);
    const shot = world.show(state, baseOf(state), 1, 0.016);
    expect(shot.glide).toBe(false);
    const after = at(1.5);
    expect(world.show(after, baseOf(after), 2, 0.016).glide).toBe(true);
  });
});
