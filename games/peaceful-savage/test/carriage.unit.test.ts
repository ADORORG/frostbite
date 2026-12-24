import { Quaternion, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";

import { type HeroId, heroIds } from "../src/rules/constants.ts";
import type { Face } from "../src/view/body/face.ts";
import { createMotion } from "../src/view/body/motion.ts";
import { gaits, moveOf } from "../src/view/body/moves.ts";
import { bindingsOf, people } from "../src/view/body/people.ts";
import { applyPose, buildRig, type Rig } from "../src/view/body/rig.ts";
import { eyesOf, gazeOf } from "../src/view/gaze.ts";

// How each of the family carries themselves: upright, the neck held up, looking where they go, the arms swinging evenly. Measured on their own
// bones, in degrees and metres.
const degrees = (radians: number): number => (radians * 180) / Math.PI;
const bodyOf = (hero: HeroId): Rig => {
  const person = people[hero];
  return buildRig(person.build, {
    bindings: bindingsOf(person),
    legs: person.legs,
    offsets: person.offsets,
  });
};
const at = (rig: Rig, joint: string): Vector3 =>
  rig.joint(joint).getWorldPosition(new Vector3());
const ahead = (rig: Rig, joint: string): Vector3 =>
  new Vector3(0, 0, 1).applyQuaternion(
    rig.joint(joint).getWorldQuaternion(new Quaternion()),
  );
const neckOf = (rig: Rig): number => {
  const up = at(rig, "head").sub(at(rig, "neck"));
  return degrees(Math.atan2(Math.hypot(up.x, up.z), up.y));
};
const still = (): Face => ({
  blink: vi.fn(),
  brows: vi.fn(),
  eat: vi.fn(),
  look: vi.fn(),
  settle: vi.fn(),
  show: vi.fn(),
  talk: vi.fn(),
});

interface Carried {
  readonly back: number;
  readonly hands: readonly [number, number];
  readonly neck: number;
  readonly nod: number;
  readonly turn: number;
}
function carried(
  hero: HeroId,
  how: "run" | "stand" | "walk",
  look: ((rig: Rig) => Vector3) | null = null,
): readonly Carried[] {
  const rig = bodyOf(hero);
  const motion = createMotion(rig, still(), { springs: [] }, 7, gaits[hero]);
  const leg =
    rig.joint("kneeL").position.length() +
    rig.joint("ankleL").position.length();
  const { seconds, stride } = moveOf(gaits[hero][how]);
  const speed = how === "stand" ? 0 : (stride * leg) / seconds;
  const seen: Carried[] = [];
  for (let k = 0; k < 150; k += 1) {
    rig.root.position.z += speed / 30;
    motion.update({
      dt: 1 / 30,
      expression: "calm",
      ground: () => 0,
      lookAt: look?.(rig) ?? null,
      pose: null,
      poseArms: false,
      speed,
      time: k / 30,
      turn: 0,
    });
    rig.root.updateMatrixWorld(true);
    if (k < 60) continue;
    const head = ahead(rig, "head");
    const swing = (side: string): number =>
      at(rig, `wrist${side}`).z - at(rig, `shoulder${side}`).z;
    seen.push({
      back: degrees(Math.asin(-ahead(rig, "chest").y)),
      hands: [swing("L"), swing("R")],
      neck: neckOf(rig),
      nod: degrees(Math.asin(-head.y)),
      turn: degrees(Math.atan2(head.x, head.z)),
    });
  }
  return seen;
}
const most = (values: readonly number[]): number =>
  Math.max(...values.map(Math.abs));

describe.each(heroIds)("%s", (hero) => {
  const rest = bodyOf(hero);
  applyPose(rest, {});
  rest.root.updateMatrixWorld(true);
  const natural = neckOf(rest);

  it.each(["stand", "walk", "run"] as const)(
    "holds their head up in a %s, and looks to the front",
    (how) => {
      const seen = carried(hero, how);
      expect(most(seen.map(({ nod }) => nod))).toBeLessThan(10);
      expect(most(seen.map(({ turn }) => turn))).toBeLessThan(20);
      for (const { neck } of seen) expect(neck).toBeLessThan(natural + 13);
      const lean = seen.reduce((sum, { back }) => sum + back, 0) / seen.length;
      expect(lean).toBeGreaterThan(-3);
      expect(lean).toBeLessThan(how === "run" ? 12 : 4);
    },
  );

  it("swings both arms as they walk, one as far as the other, and against each other", () => {
    const seen = carried(hero, "walk");
    const reach = (side: 0 | 1): number => {
      const all = seen.map(({ hands }) => hands[side]);
      return Math.max(...all) - Math.min(...all);
    };
    expect(reach(0)).toBeGreaterThan(0.25);
    expect(Math.abs(reach(0) - reach(1))).toBeLessThan(0.04);
    // Where one is forward the other is back.
    const together = seen.reduce(
      (sum, { hands: [left, right] }) => sum + (left - 0.05) * (right - 0.05),
      0,
    );
    expect(together).toBeLessThan(0);
  });

  it("looks down at something by their feet with their eyes, not by hanging their neck", () => {
    const seen = carried(hero, "stand", (rig) =>
      rig.root.position.clone().add(new Vector3(0, 0.1, 0.05)),
    );
    expect(most(seen.map(({ nod }) => nod))).toBeLessThan(18);
    for (const { neck } of seen) expect(neck).toBeLessThan(natural + 13);
  });
});

describe("where they look", () => {
  const standing = (x: number, z: number, height: number) => ({
    height,
    joint: () => new Vector3(x, height * 0.88, z),
  });
  const characters = {
    ali: standing(2, 0, 1.88),
    heerah: standing(3, 0, 1.74),
    kai: standing(-5, 0, 1.45),
    zora: standing(9, 9, 1.24),
  };
  const camera = new Vector3(0, 2, 8);
  const daddy = new Vector3(2, 1.1, 0);
  const look = (hero: HeroId, lookAt: Vector3 | null, speed = 0) =>
    gazeOf(hero, { camera, lookAt }, "heerah", characters, speed);

  it("is into each other's eyes when two of them are together, never at their own feet", () => {
    expect(look("heerah", daddy)).toEqual(eyesOf(characters.ali));
    expect(look("ali", daddy)).toEqual(eyesOf(characters.heerah));
    expect(look("kai", daddy)).toEqual(eyesOf(characters.ali));
  });

  it("is at what is being made, ahead on the way, and otherwise at whoever is watching", () => {
    const loom = new Vector3(20, 1, 20);
    expect(look("kai", loom)).toBe(loom);
    expect(look("kai", loom, 1.2)).toBeNull();
    expect(look("kai", null)).toBe(camera);
    // One who leads and stands there themselves.
    expect(look("heerah", new Vector3(3, 1.1, 0))).toBe(camera);
  });
});
