import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { arrowsAfter, onward } from "../src/onward.ts";
import { secondly } from "../src/page/talk/second.ts";
import { blastFull } from "../src/rules/constants.ts";
import { braziers, eggs } from "../src/rules/level.ts";
import { climbMoment, momentTicks } from "../src/rules/moments.ts";
import { vaultSpot } from "../src/rules/places.ts";
import { lockOn } from "../src/rules/powers.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { solids, standable } from "../src/rules/world.ts";
import { secondLines } from "../src/script/second.ts";
import { createArrows } from "../src/view/fx/arrows.ts";
import { boundsOf, createLock } from "../src/view/fx/lock.ts";
import { createParticles } from "../src/view/fx/particles.ts";
import { routeTo } from "../src/view/fx/route.ts";

// The arrows that lead on from the secret garden, and the light round what the dragon has locked on to.
const climbed = momentTicks[climbMoment] ?? 0;
const back: PlayState = {
  ...startRun(1),
  climbs: 2,
  eggs: 3,
  lit: 0b1111,
  momentAt: 1_000,
  played: 0b100000,
  read: 7,
  tick: 1_000 + climbed + arrowsAfter,
  vault: true,
  ...vaultSpot,
};

describe("the way on from the garden", () => {
  it("is shown nine seconds after the dragon is back down, and not before, nor above, nor after", () => {
    expect(onward(back)).not.toBeNull();
    expect(onward({ ...back, tick: back.tick - 1 })).toBeNull();
    expect(onward({ ...back, aloft: true })).toBeNull();
    expect(onward({ ...back, climbs: 0 })).toBeNull();
    expect(onward({ ...back, phase: "escape" })).toBeNull();
    expect(secondly(back, back)?.line).toBe(secondLines.onward);
  });

  it("goes round what stands in the way, all the way to the Heart Egg", () => {
    const goal = onward(back) ?? vaultSpot;
    const way = routeTo(goal, back).from(back, 500, 200);
    expect(way.length).toBeGreaterThan(40);
    const blocking = solids(back);
    const barred = way.filter((at) => !standable(at, blocking));
    expect(barred.length).toBeLessThan(way.length / 12);
    const last = way.at(-1) ?? vaultSpot;
    const heart = eggs[2] ?? vaultSpot;
    expect(Math.hypot(last.x - heart.x, last.z - heart.z)).toBeLessThan(2_800);
  });

  it("is drawn as arrows on the floor, and put away again", () => {
    const arrows = createArrows();
    arrows.update(back, 1);
    expect(arrows.mesh.visible).toBe(true);
    expect(arrows.mesh.count).toBeGreaterThan(10);
    arrows.update({ ...back, phase: "escape" }, 2);
    expect(arrows.mesh.visible).toBe(false);
  });
});

describe("the lock drawn", () => {
  const cold = braziers[0] ?? { x: 0, z: 0 };
  const facing: PlayState = {
    ...startRun(1),
    facing: 0,
    tick: 300,
    x: cold.x,
    z: cold.z + 3_000,
  };
  const fire = createParticles(200, () => 0.5);

  it("stands round what is locked on to, crackles as the charge builds, and goes when there is nothing", () => {
    const lock = createLock();
    const mouth = new Vector3(cold.x / 1000, 0.7, cold.z / 1000 + 2.6);
    const [sigil, bolts] = lock.group.children;
    lock.update(facing, mouth, 1, 1 / 30, fire);
    expect(lock.group.visible).toBe(true);
    expect(bolts?.visible).toBe(false);
    expect(sigil?.visible).toBe(true);
    for (let k = 0; k < 20; k += 1)
      lock.update(
        { ...facing, charge: blastFull, charging: true },
        mouth,
        1 + k / 30,
        1 / 30,
        fire,
      );
    expect(bolts?.visible).toBe(true);
    for (let k = 0; k < 20; k += 1)
      lock.update({ ...facing, facing: 8, z: 7_000 }, mouth, 3, 1 / 30, fire);
    expect(lock.group.visible).toBe(false);
  });

  it("is as big as the thing", () => {
    const near = lockOn(facing);
    if (near === null) throw new Error("nothing locked on to");
    const kinds = ["rock", "wall", "banana", "gate", "guard"] as const;
    for (const kind of kinds)
      expect(boundsOf({ ...near, kind }).size).toBeGreaterThan(0.4);
    const sizes = [undefined, 600, 1_150, 3_950].map(
      (wide) => boundsOf(wide === undefined ? near : { ...near, wide }).size,
    );
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
    expect(boundsOf({ ...near, index: 8 }).high).toBeGreaterThan(1);
    expect(boundsOf({ ...near, index: 12 }).high).toBeGreaterThan(1.6);
  });
});
