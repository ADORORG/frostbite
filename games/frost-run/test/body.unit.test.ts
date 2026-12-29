// @vitest-environment jsdom
import { Mesh, Scene, SkinnedMesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { leads } from "../src/rules/leads.ts";
import {
  bonesOf,
  type CreatureName,
  eyesOf,
  shapeOf,
} from "../src/screen/body/shape.ts";
import { HeroView } from "../src/screen/hero.ts";
import { characters } from "../src/screen/move/characters.ts";
import { Turntable } from "../src/screen/turntable.ts";

const creatures: readonly CreatureName[] = [
  "hrimm",
  "lumen",
  "nib",
  "penguin",
  "pip",
  "volt",
  "whale",
];
const nowhere = new Vector3();
const standing = {
  airborne: false,
  ducking: false,
  eyesOn: null,
  facing: 0,
  grown: false,
  hovering: false,
  lost: false,
  place: nowhere,
  rolling: false,
  safe: false,
  select: false,
  shooting: false,
  stunned: false,
  velocity: nowhere,
  won: false,
};

describe("the bodies", () => {
  it.each(creatures)(
    "%s has a skin of whole triangles, every point of it held by its own bones",
    (name) => {
      const shape = shapeOf(name);
      const bones = bonesOf(name).length;
      const many = shape.getAttribute("position").count;
      expect(many).toBeGreaterThan(300);
      const index = shape.getIndex();
      expect((index?.count ?? 1) % 3).toBe(0);
      expect(Math.max(...(index?.array ?? [many]))).toBeLessThan(many);
      const held = shape.getAttribute("skinWeight");
      const by = shape.getAttribute("skinIndex");
      for (let k = 0; k < many; k += 7) {
        const all = [0, 1, 2, 3].map((at) => held.getComponent(k, at));
        expect(all.reduce((sum, one) => sum + one, 0)).toBeCloseTo(1, 1);
        for (let at = 0; at < 4; at += 1)
          if ((all[at] ?? 0) > 0)
            expect(by.getComponent(k, at)).toBeLessThan(bones);
      }
      if (name !== "whale") expect(eyesOf(name).length).toBeGreaterThan(0);
    },
  );
});

describe("a hero that moves", () => {
  it.each(leads.map((lead) => [lead.id, lead] as const))(
    "%s runs on feet that stay where they come down",
    (id, lead) => {
      const hero = new HeroView(lead);
      const velocity = new Vector3(0, 0, 4.5);
      const place = new Vector3();
      const foot = characters[id].legs[0]?.[2] ?? "";
      const was = new Vector3();
      const now = new Vector3();
      let still = 0;
      let steps = 0;
      for (let frame = 0; frame < 240; frame += 1) {
        place.z += velocity.z / 120;
        hero.update(1 / 120, { ...standing, place, velocity });
        steps += hero.trodden.length;
        hero.root.updateMatrixWorld(true);
        hero.spot(foot, now);
        // A foot on the ground does not go along with the body.
        if (frame > 60 && now.distanceTo(was) < 0.012) still += 1;
        was.copy(now);
      }
      expect(steps).toBeGreaterThan(3);
      expect(still).toBeGreaterThan(6);
      hero.dispose();
    },
  );

  it("does everything it can be asked to, and comes to rest standing where it is", () => {
    for (const lead of leads) {
      const hero = new HeroView(lead);
      const scene = new Scene();
      scene.add(hero.root, hero.blob);
      const acts = [
        { airborne: true },
        { airborne: true, hovering: true },
        { rolling: true, velocity: new Vector3(3, 0, 0) },
        { ducking: true },
        { shooting: true },
        { stunned: true },
        { safe: true },
        { lost: true },
        { won: true },
        { grown: true },
        { select: true, eyesOn: new Vector3(1, 1, 3) },
        // Left alone, long enough for all of its habits.
        {},
      ];
      for (const act of acts)
        for (let frame = 0; frame < (act.won ? 60 : 900); frame += 1)
          hero.update(1 / 30, { ...standing, ...act });
      expect(hero.grown).toBeCloseTo(1, 1);
      hero.root.traverse((part) => {
        if (part instanceof SkinnedMesh)
          for (const bone of part.skeleton.bones)
            expect(Number.isFinite(bone.quaternion.w)).toBe(true);
      });
      hero.dispose();
      expect(scene.children).toHaveLength(0);
    }
  });
});

describe("the hero select's ring", () => {
  it("brings the chosen hero to the front, shows and hides as one, and sits a hero alone for its portrait", () => {
    const scene = new Scene();
    const ring = new Turntable(scene);
    const eye = new Vector3(0, 1, 6);
    ring.choose(-2);
    for (let frame = 0; frame < 200; frame += 1) ring.update(1 / 30, eye);
    const { at, tall } = ring.sit(3);
    expect(at.z).toBeGreaterThan(1);
    expect(tall).toBeGreaterThan(0.5);
    const seen = (): number =>
      scene.children.filter((each) => each.visible && !(each instanceof Mesh))
        .length;
    const alone = seen();
    ring.rise();
    expect(seen()).toBeGreaterThan(alone);
    ring.shown = false;
    expect(scene.children.some((each) => each.visible)).toBe(false);
    ring.update(1 / 30, eye);
    ring.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
