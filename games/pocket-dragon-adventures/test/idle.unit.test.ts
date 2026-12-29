import { Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { layClip } from "../src/view/beast/clips.ts";
import { createFlow } from "../src/view/beast/flow.ts";
import { breathAt } from "../src/view/beast/life.ts";
import { applyStance } from "../src/view/beast/pose.ts";
import { type BeastRig, buildBeast } from "../src/view/beast/rig.ts";
import { neutral } from "../src/view/beast/stance.ts";
import { createRunner } from "../src/view/cast/runner.ts";
import { type DragonModel, loadDragon } from "../src/view/dragons/load.ts";
import { createIdling } from "../src/view/idling.ts";

// The dragon at rest is never stiff: clips ease into one another, every joint follows through, it breathes and looks about while it sits,
// its paws stay where they are, and nothing ever snaps from one place to another.
let model: DragonModel;
beforeAll(async () => {
  model = await loadDragon("tiger");
}, 60_000);

const turnOf = (rig: BeastRig): Quaternion =>
  rig.bones.hips.getWorldQuaternion(new Quaternion());

describe("laying a clip on a pose", () => {
  // The blend once lost the clip altogether at any weight under one, so every idle began and ended with a snap.
  it("mixes the two by its weight, all the way from the one to the other", () => {
    const rig = buildBeast(model, "tiger", "cast", 0);
    const at = (weight: number): Quaternion => {
      applyStance(rig, neutral(), 0);
      layClip(rig, "Sit_Idle", 0.5, weight);
      return turnOf(rig);
    };
    const standing = at(0);
    const sitting = at(1);
    const all = standing.angleTo(sitting);
    expect(all).toBeGreaterThan(0.3);
    let last = -1;
    for (const weight of [0.1, 0.3, 0.5, 0.7, 0.9, 0.999]) {
      const now = at(weight).angleTo(standing) / all;
      expect(now).toBeGreaterThan(last);
      expect(Math.abs(now - weight)).toBeLessThan(0.12);
      last = now;
    }
  });
});

describe("follow-through", () => {
  it("arrives a little late and a little past, then settles; and does nothing when it is off", () => {
    const rig = buildBeast(model, "tiger", "cast", 0);
    const flow = createFlow();
    const pose = (turned: number, amount: number): number => {
      const stance = neutral();
      stance.headYaw = turned;
      applyStance(rig, stance, 0);
      const wanted = rig.bones.head.getWorldQuaternion(new Quaternion());
      flow.apply(rig, 1 / 60, amount);
      return rig.bones.head
        .getWorldQuaternion(new Quaternion())
        .angleTo(wanted);
    };
    pose(0, 1);
    const behind = Array.from({ length: 120 }, () => pose(0.8, 1));
    expect(behind[0]).toBeGreaterThan(0.6);
    expect(behind[12]).toBeLessThan(0.45);
    expect(behind.at(-1)).toBeLessThan(0.01);
    // Past the mark and back: it gets close, goes off again, and comes back.
    const closest = behind.findIndex((off) => off < 0.05);
    expect(Math.max(...behind.slice(closest))).toBeGreaterThan(
      Math.min(...behind.slice(closest)) + 0.01,
    );
    expect(pose(0, 0)).toBeLessThan(1e-3);
  });

  it("draws a breath in quicker than it lets it go", () => {
    expect(breathAt(0)).toBe(-1);
    expect(breathAt(0.4)).toBeCloseTo(1, 5);
    expect(breathAt(0.7)).toBeLessThan(0.9);
    expect(breathAt(1.4)).toBeCloseTo(breathAt(0.4), 5);
  });
});

describe("a dragon idling for a minute and more", () => {
  it("never snaps, never freezes, and keeps its paws where they are while it sits", () => {
    const runner = createRunner(model, "tiger", 0, 1.5);
    const idling = createIdling();
    const still = new Vector3();
    const step = 1 / 30;
    const paws = ["frontLowL", "frontLowR", "hindLowL", "hindLowR"] as const;
    const was = paws.map(() => new Vector3());
    const now = new Vector3();
    const head = new Quaternion();
    const headWas = new Quaternion();
    let looked = 0;
    let sat = 0;
    let farthest = 0;
    let slid = 0;
    for (let frame = 0; frame < 30 * 62; frame += 1) {
      const idle = idling.update(step, true);
      runner.step(still, 0, step, frame * step, idle === null ? {} : { idle });
      const { bones } = runner.rig;
      const sitting = idle !== null && idle.weight > 0.999 && !idle.over;
      paws.forEach((name, i) => {
        bones[name].getWorldPosition(now);
        const moved = now.distanceTo(was[i] ?? now);
        // Its spin after its tail carries its paws round, and it jumps up at the glass; nothing else moves them far in a frame.
        const doing = idle?.antic?.name;
        if (frame > 0 && doing !== "chase" && doing !== "lick")
          farthest = Math.max(farthest, moved);
        if (sitting && frame > 0) slid = Math.max(slid, moved);
        was[i]?.copy(now);
      });
      bones.head.getWorldQuaternion(head);
      if (sitting) {
        sat += 1;
        looked += head.angleTo(headWas);
      }
      headWas.copy(head);
    }
    expect(farthest).toBeLessThan(0.075);
    expect(slid).toBeLessThan(0.012);
    // On average its head turns more than a tenth of a radian a second as it sits.
    expect(looked / (sat * step)).toBeGreaterThan(0.1);
    runner.dispose();
  });
});
