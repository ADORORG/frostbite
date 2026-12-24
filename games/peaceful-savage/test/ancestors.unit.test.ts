import {
  DataUtils,
  InstancedMesh,
  Matrix4,
  type Object3D,
  Vector3,
} from "three";
import { describe, expect, it } from "vitest";

import { farewell } from "../src/view/farewell.ts";
import { buildAncestors } from "../src/view/world/ancestors.ts";
import {
  inNumber,
  numberLasts,
  type Numbers,
  onBeat,
} from "../src/view/world/choreography.ts";
import { buildCrowd } from "../src/view/world/crowd.ts";
import {
  dances,
  danceJoint,
  danceLasts,
  jointNames,
  stepsOf,
} from "../src/view/world/spirit-steps.ts";
import { spiritShapes } from "../src/view/world/spirits.ts";
import { beatsPerSecond } from "../src/view/world/stage.ts";

// One joint's matrix out of the picture the steps are written in.
function jointAt(hero: "ali" | "heerah", row: number, joint: string): Matrix4 {
  const { data, width } = stepsOf(hero).picture.image;
  const at = (row * width + jointNames.indexOf(joint) * 3) * 4;
  const n = (k: number): number =>
    DataUtils.fromHalfFloat(Number(data?.[at + k] ?? 0));
  // prettier-ignore
  return new Matrix4().set(
    n(0), n(1), n(2), n(3),
    n(4), n(5), n(6), n(7),
    n(8), n(9), n(10), n(11),
    0, 0, 0, 1,
  );
}
const rowsOf = (group: Object3D): number[] => {
  const out: number[] = [];
  group.traverse((one) => {
    if (one instanceof InstancedMesh) {
      const rows = one.geometry.getAttribute("rows");
      for (let k = 0; k < rows.count; k += 1) out.push(rows.getX(k));
    }
  });
  return out;
};

describe("the ancestors' dances", () => {
  it("are worked out ahead: whole steps, with every joint turned and not stretched, and hands that fly", () => {
    for (const hero of ["heerah", "ali"] as const)
      for (const dance of dances) {
        const heights: number[] = [];
        for (let since = 0; since < danceLasts(dance); since += 0.2) {
          const row = stepsOf(hero).row(dance, since);
          const matrix = jointAt(hero, row, "wristR");
          expect(matrix.determinant()).toBeCloseTo(1, 1);
          heights.push(new Vector3(0, 1, 0).applyMatrix4(matrix).y);
        }
        const flies = Math.max(...heights) - Math.min(...heights);
        expect(flies, `${hero} ${dance}`).toBeGreaterThan(0.02);
      }
  });

  it("go round for ever, each in its own rows, and hang fingers on hands", () => {
    const steps = stepsOf("ali");
    const row = steps.row("praise", 0.5);
    expect(steps.row("praise", 0.5 + danceLasts("praise") * 3)).toBeCloseTo(
      row,
      -1,
    );
    expect(steps.row("greet", 0)).not.toBe(steps.row("praise", 0));
    expect(danceJoint("indexL2")).toBe(jointNames.indexOf("wristL"));
    expect(danceJoint("thumbR1")).toBe(jointNames.indexOf("wristR"));
    expect(danceJoint("jaw")).toBe(jointNames.indexOf("head"));
  });

  it("keep to the beat, and one number fades into the next", () => {
    for (const dance of dances) {
      const beats = (danceLasts(dance) / onBeat(dance)) * beatsPerSecond;
      expect(Math.abs(beats - Math.round(beats))).toBeLessThan(1e-6);
      expect(onBeat(dance)).toBeGreaterThan(0.75);
      expect(onBeat(dance)).toBeLessThan(1.3);
    }
    const numbers: Numbers = [
      ["praise", "answer"],
      ["whirl", "whirl"],
    ];
    expect(inNumber(numbers, 1, 0, false).dance).toBe("praise");
    expect(inNumber(numbers, 1, 0, true).dance).toBe("answer");
    const changing = inNumber(numbers, numberLasts - 0.2, 0, false);
    expect(changing.next?.dance).toBe("whirl");
    const changed = inNumber(numbers, numberLasts + 0.01, 0, false);
    expect(changed.dance).toBe("whirl");
    expect(changed.at).toBeGreaterThan(0.5);
    // A row behind is a little behind.
    expect(inNumber(numbers, 1, 0.3, false).at).toBeLessThan(
      inNumber(numbers, 1, 0, false).at,
    );
    expect(inNumber([["drums", "drums"]], 30, 0, false).next).toBeUndefined();
  });

  it("have every part of a figure hung on joints that move", () => {
    for (const shape of spiritShapes(false)) {
      const [bone, much] = [
        shape.getAttribute("bone"),
        shape.getAttribute("much"),
      ];
      for (let k = 0; k < bone.count; k += 37) {
        const all = [0, 1, 2, 3].map((c) => much.getComponent(k, c));
        expect(all.reduce((sum, one) => sum + one, 0)).toBeCloseTo(1, 1);
        expect(bone.getX(k)).toBeLessThan(jointNames.length);
      }
    }
  });

  it("are danced round the tree after a greeting, and all about the stage", () => {
    const home = buildAncestors(false);
    home.update(farewell.appear[0] + 0.3, 1);
    const greeting = rowsOf(home.group);
    home.update(farewell.appear[0] + 3.4, 4);
    expect(home.group.visible).toBe(true);
    expect(rowsOf(home.group)).not.toEqual(greeting);
    home.update(null, 0);
    expect(home.group.visible).toBe(false);
    const crowd = buildCrowd(false);
    crowd.update(farewell.show[0] + 4, 0.2);
    const once = rowsOf(crowd.group);
    // Not one thing, but many at once.
    expect(new Set(once).size).toBeGreaterThan(6);
    crowd.update(farewell.show[0] + 4.5, 0.7);
    expect(rowsOf(crowd.group)).not.toEqual(once);
  });
});
