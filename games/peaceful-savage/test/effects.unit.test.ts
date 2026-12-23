import { type InstancedMesh, Mesh, ShaderMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { creations } from "../src/rules/create.ts";
import type { MomentKind } from "../src/rules/moments.ts";
import { groundAt } from "../src/view/world/ground.ts";
import { buildCreations, makers } from "../src/view/world/creations.ts";
import { darting, mouthing, restless } from "../src/view/body/mouthing.ts";
import { buildEffects } from "../src/view/fx.ts";
import { createArrows, laidAlong } from "../src/view/fx/arrows.ts";
import { createShocks } from "../src/view/fx/shock.ts";
import { createTrails } from "../src/view/fx/trails.ts";
import { led } from "./support/states.ts";

const momentOf = (kind: MomentKind, step: number) => ({
  arg: 0,
  exhaleUntil: -1,
  holding: -1,
  kind,
  since: 0,
  skill: -1,
  step,
  target: -1,
});

describe("the arrows that show the way", () => {
  it("lie along it evenly, each pointing the way to walk, over the ground and up the porch's steps", () => {
    const way = [
      new Vector3(0, 0.05, -10),
      new Vector3(0, 0.05, -0.9),
      new Vector3(0, 0.05, 2),
      new Vector3(3, 0.05, 2),
    ];
    const laid = laidAlong(way);
    expect(laid.length).toBeGreaterThan(15);
    laid.forEach(({ at, yaw }, k) => {
      expect(at.y).toBeCloseTo(groundAt(at.x, at.z) + 0.05);
      const before = laid[k - 1];
      if (before === undefined) return;
      // Up on the porch they stand higher than on the grass; between them, a stride.
      const apart = Math.hypot(at.x - before.at.x, at.z - before.at.z);
      expect(apart).toBeLessThan(0.63);
      if (at.z < 1.5) expect(yaw).toBeCloseTo(0);
    });
    // From the lawn, up the steps, to the floor of the porch.
    const heights = laid.map(({ at }) => at.y);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.3);
    expect(laid.at(-1)?.yaw).toBeCloseTo(Math.PI / 2);
    // Too short a way for any.
    expect(laidAlong([new Vector3(), new Vector3(0, 0, 0.5)])).toEqual([]);
    expect(laidAlong([])).toEqual([]);
  });

  it("come up when there is a way to show, stand a great arrow over its end, and fade when there is none", () => {
    const arrows = createArrows();
    const way = [new Vector3(0, 0, -20), new Vector3(0, 0, -10)];
    arrows.update(null, 0, 0.1);
    expect(arrows.group.visible).toBe(false);
    for (let k = 0; k < 30; k += 1) arrows.update(way, k / 10, 0.1);
    expect(arrows.group.visible).toBe(true);
    const [laid, over] = arrows.group.children;
    expect((laid as InstancedMesh).count).toBe(laidAlong(way).length);
    expect(over?.position.z).toBe(-10);
    for (let k = 0; k < 40; k += 1) arrows.update(null, 3 + k / 10, 0.1);
    expect(arrows.group.visible).toBe(false);
  });
});

describe("light in the air", () => {
  it("trails the hands while they trace, begins again when a hand is suddenly elsewhere, and dies away after", () => {
    const trails = createTrails();
    const drawn = () => trails.group.children.filter((one) => one.visible);
    const reach = (line: Mesh | undefined): number => {
      const at = line?.geometry.getAttribute("position");
      let far = 0;
      for (let k = 1; at !== undefined && k < at.count; k += 1)
        far = Math.max(far, Math.abs(at.getX(k) - at.getX(0)));
      return far;
    };
    for (let k = 0; k < 20; k += 1)
      trails.update([new Vector3(k * 0.01, 1, 0), new Vector3(0, 1, 0)], true);
    expect(drawn()).toHaveLength(2);
    expect(reach(drawn()[0] as Mesh)).toBeCloseTo(0.19);
    // Another scene: no streak from there to here.
    for (let k = 0; k < 3; k += 1)
      trails.update([new Vector3(9 + k * 0.01, 1, 0)], true);
    expect(reach(trails.group.children[0] as Mesh)).toBeCloseTo(0.02);
    for (let k = 0; k < 60; k += 1) trails.update([], false);
    expect(drawn()).toHaveLength(0);
  });

  it("bursts out in a ring where something is done, three at once at the most, and is gone in a moment", () => {
    const shocks = createShocks();
    const seen = () => shocks.group.children.filter((one) => one.visible);
    expect(seen()).toHaveLength(0);
    for (let k = 0; k < 4; k += 1) shocks.burst(new Vector3(k, 0, 0), 1);
    expect(seen()).toHaveLength(3);
    expect(seen().map(({ position }) => position.x)).toEqual([3, 1, 2]);
    shocks.update(0.1);
    expect(seen()).toHaveLength(3);
    for (let k = 0; k < 40; k += 1) shocks.update(0.1);
    expect(seen()).toHaveLength(0);
  });

  it("lays the gold thread along the way, and takes it up when there is none", () => {
    const effects = buildEffects();
    const count = effects.group.children.length;
    const way = [new Vector3(0, 0, -20), new Vector3(0, 0, -10)];
    effects.burst(new Vector3(), 1);
    effects.update([], false, way, true, 0.5, 1, 0.1);
    effects.update([], false, way, true, 0.5, 1.1, 0.1);
    expect(effects.group.children).toHaveLength(count + 1);
    effects.update([], false, [new Vector3()], false, 0.5, 1.2, 0.1);
    expect(effects.group.children).toHaveLength(count);
    effects.update([], false, null, false, 0.5, 1.3, 0.1);
    expect(effects.group.children).toHaveLength(count);
  });
});

describe("what the family makes, drawn", () => {
  it("is nothing before it is begun, grows with each step, and is made of a great many parts", () => {
    for (const { id } of creations) {
      const made = makers[id]();
      made.show(0, 0);
      expect(made.group.visible).toBe(false);
      for (const grown of [0.2, 0.5, 0.75, 1]) made.show(grown, grown * 9);
      expect(made.group.visible).toBe(true);
      let triangles = 0;
      made.group.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        const { geometry } = part;
        triangles +=
          (geometry.index?.count ?? geometry.getAttribute("position").count) /
          3;
        // No name in a shader may hold two underscores together: the graphics refuse it.
        if (part.material instanceof ShaderMaterial)
          expect(
            /\b\w*__\w*\b/.exec(
              part.material.fragmentShader + part.material.vertexShader,
            ),
          ).toBeNull();
      });
      expect(triangles).toBeGreaterThan(3_000);
    }
  });

  it("rises step by step through its moment, and stays once it is made", () => {
    const shown = buildCreations();
    const seen = () => shown.group.children.filter((one) => one.visible).length;
    shown.update(led(), 0);
    expect(seen()).toBe(0);
    const making = led({ moment: momentOf("hologram", 2) });
    for (let time = 0; time < 4; time += 0.1) shown.update(making, time);
    expect(seen()).toBe(1);
    const all = led({ made: ["ali", "heerah", "kai", "zora"] });
    for (let time = 4; time < 9; time += 0.1) shown.update(all, time);
    expect(seen()).toBe(4);
    // A new run begins with nothing made.
    shown.update(led(), 9);
    expect(seen()).toBe(0);
  });
});

describe("a face that is never still", () => {
  it("opens on three shapes as it talks, with rests between words, and never more than wide open", () => {
    const most = { ah: 0, ee: 0, oo: 0 };
    let shut = 0;
    let steps = 0;
    for (let time = 0; time < 20; time += 0.02) {
      const { ah, ee, oo } = mouthing(time);
      for (const shape of [ah, ee, oo]) {
        expect(shape).toBeGreaterThanOrEqual(0);
        expect(shape).toBeLessThanOrEqual(1);
      }
      most.ah = Math.max(most.ah, ah);
      most.ee = Math.max(most.ee, ee);
      most.oo = Math.max(most.oo, oo);
      steps += 1;
      if (ah + ee + oo === 0) shut += 1;
      const { breath, brow, corner } = restless(time);
      const { aside, down } = darting(time);
      for (const one of [breath, brow, corner])
        expect(Math.abs(one)).toBeLessThanOrEqual(1);
      expect(Math.hypot(aside, down)).toBeLessThan(0.08);
    }
    for (const one of Object.values(most)) expect(one).toBeGreaterThan(0.6);
    expect(shut / steps).toBeGreaterThan(0.1);
    expect(shut / steps).toBeLessThan(0.5);
  });
});
