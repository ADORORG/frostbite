import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { type HeroId, heroIds } from "../src/rules/constants.ts";
import {
  carryHead,
  carryNeck,
  recorded,
  straightens,
  within,
} from "../src/view/body/carriage.ts";
import packed from "../src/view/body/data/moves.json" with { type: "json" };
import { createMotion } from "../src/view/body/motion.ts";
import { gaits, type MoveName, moveOf } from "../src/view/body/moves.ts";
import { applyPose, type Pose, type Rig } from "../src/view/body/rig.ts";
import { at, bodyOf, degrees, stillFace, turnOf } from "./support/bodies.ts";

// Nobody's neck gives way: in every movement there is, on every one of the family, the neck stays on the back it stands on and the head
// stays level on it, whatever the person who was recorded did with theirs.
const upOf = (turn: Quaternion): Vector3 =>
  new Vector3(0, 1, 0).applyQuaternion(turn);
const between = (one: Vector3, other: Vector3): number =>
  degrees(one.angleTo(other));

interface Held {
  // Between the neck and the back it stands on, against how they are at rest.
  readonly bend: number;
  // From upright.
  readonly back: number;
  readonly head: number;
  // How much further than the back the neck leans.
  readonly hangs: number;
}

const neckOn = (rig: Rig): Vector3 =>
  at(rig, "head")
    .sub(at(rig, "neck"))
    .applyQuaternion(turnOf(rig, "chest").invert())
    .normalize();

function seen(
  hero: HeroId,
  name: MoveName | null,
  pose: Pose | null = null,
  look = new Vector3(0, 1.5, 4),
): readonly Held[] {
  const rig = bodyOf(hero);
  applyPose(rig, {});
  rig.root.updateMatrixWorld(true);
  const rest = neckOn(rig);
  const motion = createMotion(
    rig,
    stillFace(),
    { springs: [] },
    7,
    gaits[hero],
  );
  const frames = Math.ceil(
    (name === null ? 1 : Math.min(6, moveOf(name).seconds)) * 15,
  );
  const upright = new Vector3(0, 1, 0);
  return Array.from({ length: frames + 15 }, (_, k) => {
    motion.update({
      dt: 1 / 15,
      expression: "calm",
      ground: () => 0,
      lookAt: look,
      moving: name === null ? null : { name },
      pose,
      poseArms: pose !== null,
      speed: 0,
      time: k / 15,
      turn: 0,
    });
    rig.root.updateMatrixWorld(true);
    const chest = turnOf(rig, "chest");
    const back = between(upOf(chest), upright);
    return {
      back,
      bend: between(neckOn(rig), rest),
      hangs: between(upOf(turnOf(rig, "neck")), upright) - back,
      head: between(upOf(turnOf(rig, "head")), upright),
    };
  }).slice(10);
}
const most = (held: readonly Held[], of: keyof Held): number =>
  Math.max(...held.map((one) => one[of]));

const moves = Object.keys(packed.moves).flatMap((name) =>
  name in packed.moves ? [name as MoveName] : [],
);

describe.each(heroIds)("%s", (hero) => {
  it.each(moves)("keeps their head on their shoulders in %s", (name) => {
    const held = seen(hero, name);
    // A leaning back is what the neck bends most for, and then toward upright.
    expect(most(held, "bend")).toBeLessThan(26);
    expect(most(held, "hangs")).toBeLessThan(9);
    expect(most(held, "back")).toBeLessThan(50);
    expect(most(held, "head")).toBeLessThan(26);
  });

  it("waves with a straight neck and a level head", () => {
    const wave = moves.find((name) => name.toLowerCase() === `wave${hero}`);
    const held = seen(hero, wave ?? null);
    expect(wave).toBeDefined();
    expect(most(held, "bend")).toBeLessThan(11);
    expect(most(held, "head")).toBeLessThan(13);
  });

  it("nods and tilts no further than a head goes, looking down at the same time", () => {
    const held = seen(
      hero,
      null,
      { "head.nod": 0.6, "head.tilt": 0.5 },
      new Vector3(0, 0, 0.4),
    );
    expect(most(held, "head")).toBeGreaterThan(20);
    expect(most(held, "head")).toBeLessThan(36);
    expect(most(held, "bend")).toBeLessThan(8);
  });
});

describe("how a head is carried", () => {
  const leant = (x: number, z: number): Quaternion =>
    new Quaternion().setFromAxisAngle(new Vector3(x, 0, z).normalize(), 1);
  const about = (yaw: number): Quaternion =>
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw);
  const upright = new Vector3(0, 1, 0);

  it("leaves what is small as it is, and never lets the rest go past its most", () => {
    expect(within(0.1, 0.4)).toBe(0.1);
    expect(within(-0.2, 0.4)).toBe(-0.2);
    expect(within(0.3, 0.4)).toBeLessThan(0.3);
    expect(within(-9, 0.4)).toBeGreaterThanOrEqual(-0.4);
  });

  it("brings the neck part of the way back upright from a leaning back", () => {
    const back = leant(1, 0);
    const neck = new Quaternion();
    carryNeck(neck, back);
    const lean = upOf(back.clone().multiply(neck)).angleTo(upright);
    expect(lean).toBeLessThan(0.75);
    expect(lean).toBeGreaterThan(0.5);
    // On a straight back it stays straight.
    carryNeck(neck.identity(), new Quaternion());
    expect(neck.angleTo(new Quaternion())).toBeCloseTo(0);
  });

  it("tilts a head less to the side than forward, whichever way they are turned", () => {
    for (const yaw of [0, 1.4, 3, -2.2]) {
      const forward = about(yaw).multiply(leant(1, 0));
      const aside = about(yaw).multiply(leant(0, 1));
      // The neck is turned as they are, so nothing holds the head back but how far it may tilt.
      const neck = about(yaw);
      carryHead(forward, neck, recorded);
      carryHead(aside, neck, recorded);
      expect(upOf(forward).angleTo(upright)).toBeCloseTo(0.24, 1);
      expect(upOf(aside).angleTo(upright)).toBeCloseTo(0.12, 1);
      expect(upOf(aside).angleTo(upright)).toBeLessThan(0.13);
    }
  });

  it("turns no head further round on its neck than a neck goes", () => {
    const head = about(3);
    carryHead(head, new Quaternion(), recorded);
    expect(head.angleTo(new Quaternion())).toBeLessThanOrEqual(1);
  });

  it("straightens a back that is bent in half, and leaves a small lean alone", () => {
    expect(straightens(new Quaternion())).toBe(1);
    expect(straightens(new Quaternion().slerp(leant(1, 0), 0.3))).toBeCloseTo(
      1,
    );
    expect(straightens(leant(1, 0))).toBeLessThan(0.8);
  });
});
