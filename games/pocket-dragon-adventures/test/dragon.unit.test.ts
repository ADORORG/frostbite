import { Box3, Group, Mesh, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import type { Action } from "../src/view/dragon/actions.ts";
import { envelope } from "../src/view/dragon/actions.ts";
import { holdWorld, reach } from "../src/view/dragon/ik.ts";
import { hatchlingLook, tigerLook } from "../src/view/dragon/look.ts";
import {
  blinkAt,
  type Motion,
  poseDragon,
  restMotion,
  runShare,
} from "../src/view/dragon/motion.ts";
import { hex, mix, smooth } from "../src/view/dragon/paint.ts";
import { buildDragon } from "../src/view/dragon/rig.ts";
import {
  actionOf,
  bearing,
  createHero,
  lookTarget,
  wrap,
  yawOf,
} from "../src/view/hero.ts";
import { eggs, incubator } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";

// The tiger dragon and the hatchlings, built joint by joint: every part can move, nothing breaks a body, and every action can be laid
// over every gait. And the hero, the run's state turned into how the dragon moves.
const actions: readonly Action[] = [
  "none",
  "fire",
  "roll",
  "hop",
  "reach",
  "carry",
  "hurt",
  "cheer",
  "sit",
  "crouch",
];
const finite = (group: Group): boolean => {
  const box = new Box3().setFromObject(group);
  return [box.min.x, box.min.y, box.max.x, box.max.y, box.max.z].every(
    Number.isFinite,
  );
};

describe("a dragon's body", () => {
  it("is built whole at every level of detail, for the tiger and for a hatchling", () => {
    for (const [look, detail] of [
      [tigerLook, 0],
      [tigerLook, 2],
      [hatchlingLook, 1],
    ] as const) {
      const rig = buildDragon(look, detail);
      let meshes = 0;
      rig.root.traverse((part) => {
        if (part instanceof Mesh) meshes += 1;
      });
      expect(meshes).toBeGreaterThan(20);
      expect(rig.bandana === null).toBe(look.kind === "hatchling");
      poseDragon(rig, restMotion);
      const height = new Box3().setFromObject(rig.root).max.y;
      expect(height).toBeGreaterThan(look.kind === "tiger" ? 0.7 : 0.5);
      expect(height).toBeLessThan(1.4);
      rig.dispose();
    }
  });

  it("walks, runs on all fours and takes every action at every point of it, without breaking", () => {
    const rig = buildDragon(tigerLook, 0);
    for (const speed of [0, 1.2, 3.6])
      for (const action of actions)
        for (const actionT of [0, 0.1, 0.5, 0.95]) {
          const motion: Motion = {
            ...restMotion,
            action,
            actionT,
            lean: 0.4,
            lift: 0.05,
            lookYaw: 0.3,
            speed,
            stride: 1.7,
            time: 2.2,
          };
          poseDragon(rig, motion);
          expect(finite(rig.root)).toBe(true);
        }
    expect(runShare(0)).toBe(0);
    expect(runShare(5)).toBe(1);
    expect(envelope(0.5)).toBe(1);
    expect(envelope(0)).toBe(0);
    expect(blinkAt(0.05)).toBeGreaterThan(0);
  });

  it("reaches a paw to a point and holds a foot flat, whatever its parents do", () => {
    const rig = buildDragon(tigerLook, 0);
    poseDragon(rig, restMotion);
    const leg = rig.legs[0];
    const target = leg.end
      .getWorldPosition(new Vector3())
      .add(new Vector3(0, 0.02, 0.03));
    reach(leg, target, new Vector3(0, 0, 1));
    expect(
      leg.end.getWorldPosition(new Vector3()).distanceTo(target),
    ).toBeLessThan(0.01);
    reach(leg, leg.top.getWorldPosition(new Vector3()), new Vector3(0, 0, 0));
    holdWorld(leg.end, new Quaternion());
    const loose = new Group();
    holdWorld(loose, new Quaternion(0, 1, 0, 0));
    expect(loose.quaternion.y).toBe(1);
  });

  it("is painted from the look's own colours", () => {
    expect(hex("#ff0000")).toEqual([1, 0, 0]);
    expect(mix([0, 0, 0], [1, 1, 1], 0.5)).toEqual([0.5, 0.5, 0.5]);
    expect(smooth(0, 1, 2)).toBe(1);
    expect(smooth(1, 0, 2)).toBe(0);
  });
});

describe("the hero", () => {
  it("turns the rules' ways into yaws, and looks at what is near", () => {
    expect(yawOf(4)).toBeCloseTo(Math.PI / 2, 6);
    expect(Math.abs(wrap(Math.PI * 3))).toBeCloseTo(Math.PI, 6);
    expect(wrap(Math.PI * 2.5)).toBeCloseTo(Math.PI / 2, 6);
    expect(bearing(0, -1)).toBe(0);
    const egg = eggs[0] ?? { x: 0, z: 0 };
    expect(lookTarget({ ...startRun(1), x: egg.x + 2_000, z: egg.z })).toEqual(
      egg,
    );
    expect(lookTarget(startRun(1))).toBeNull();
    expect(
      lookTarget({
        ...startRun(1),
        phase: "out",
        x: incubator.x + 3_000,
        z: incubator.z,
      }),
    ).toEqual(incubator);
  });

  it("knows what the dragon is doing from the run and its own clocks", () => {
    const state = startRun(1);
    const quiet = { fire: 1, hurt: 9, reach: 9 };
    expect(actionOf({ ...state, rolling: 6 }, 0, quiet).action).toBe("roll");
    expect(actionOf({ ...state, airborne: 8 }, 0, quiet).action).toBe("hop");
    expect(
      actionOf({ ...state, cause: "hatched", ended: true }, 0, quiet).action,
    ).toBe("cheer");
    expect(
      actionOf({ ...state, cause: "fainted", ended: true }, 0, quiet).action,
    ).toBe("sit");
    expect(actionOf(state, 0, { ...quiet, hurt: 0.2 }).action).toBe("hurt");
    expect(actionOf(state, 0, { ...quiet, fire: 0.5 }).action).toBe("fire");
    expect(actionOf(state, 0, { ...quiet, reach: 0.3 }).action).toBe("reach");
    expect(actionOf(state, 0, quiet).action).toBe("none");
  });

  it("walks where the run says, eased between ticks, and breathes fire from its mouth", () => {
    const hero = createHero(0);
    const before = startRun(1);
    const after = {
      ...before,
      breathing: true,
      lastHurt: 1,
      tick: 1,
      way: 0,
      z: before.z - 93,
    };
    hero.update(after, before, 0.5, 1 / 60, 0);
    hero.update({ ...after, eggs: 1 }, after, 1, 1 / 60, 0.1);
    expect(hero.at.z).toBeCloseTo(after.z / 1000, 6);
    const mouth = new Vector3();
    const way = new Vector3();
    hero.mouth(mouth, way);
    expect(way.length()).toBeCloseTo(1, 6);
    expect(mouth.y).toBeGreaterThan(0.5);
    hero.dispose();
  });
});
