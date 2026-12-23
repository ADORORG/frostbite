import { InstancedMesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { ways } from "../src/rules/layout.ts";
import { createRubble, type Loose } from "../src/view/fx/rubble.ts";
import { buildLoose, keepOut } from "../src/view/world/loose.ts";
import { createRooms } from "../src/view/world/rooms.ts";

const flat = {
  floor: () => 0,
  keep: (x: number, z: number) => [x, z] as const,
};
const thing = (over: Partial<Loose> = {}): Loose => ({
  roll: 0.1,
  size: 0.2,
  square: true,
  x: 0,
  y: 0.1,
  z: 0,
  ...over,
});
const walker = (x: number, z: number, vx = 0, vz = 0) => ({
  vx,
  vz,
  x,
  y: 0,
  z,
});

describe("what lies about loose", () => {
  // Walks through at a pace, along +x, then lets everything come to rest.
  const through = (loose: readonly Loose[], ground = flat) => {
    const rubble = createRubble(loose, ground);
    let hardest = 0;
    for (let k = 0; k < 40; k += 1)
      hardest = Math.max(
        hardest,
        rubble.update([walker(-1 + k * 0.05, 0.02, 1.5)], 1 / 30).hard,
      );
    for (let k = 0; k < 240; k += 1) rubble.update([], 1 / 30);
    return { hardest, pieces: rubble.pieces };
  };

  it("is shouldered aside, comes to rest, and stays there", () => {
    const { hardest, pieces } = through([thing(), thing({ x: 6 })]);
    const [kicked, far] = pieces;
    expect(hardest).toBeGreaterThan(0.2);
    expect(Math.hypot(kicked?.at.x ?? 0, kicked?.at.z ?? 0)).toBeGreaterThan(
      0.4,
    );
    expect(kicked?.still).toBeGreaterThan(0.5);
    // What nobody came near has not stirred.
    expect(far?.at.toArray()).toEqual([6, 0.1, 0]);
  });

  it("lies flat again if it is a block, and rolls on if it is a ball", () => {
    const [block] = through([thing()]).pieces;
    if (block === undefined) throw new Error("no block");
    const tops = [
      new Vector3(1, 0, 0),
      new Vector3(0, 1, 0),
      new Vector3(0, 0, 1),
    ].map((axis) => Math.abs(axis.applyQuaternion(block.turn).y));
    expect(Math.max(...tops)).toBeGreaterThan(0.995);
    const [ball] = through([thing({ roll: 0.94, square: false })]).pieces;
    expect(Math.hypot(ball?.at.x ?? 0, ball?.at.z ?? 0)).toBeGreaterThan(
      Math.hypot(block.at.x, block.at.z),
    );
  });

  it("falls onto what is under it, pushes its neighbours apart, and never goes through a wall", () => {
    const rubble = createRubble([thing({ y: 1.4 }), thing({ x: 0.05 })], {
      floor: () => 0,
      keep: (x, z) => [Math.min(0.5, x), Math.max(-0.5, z)],
    });
    const [top, low] = rubble.pieces;
    if (top === undefined || low === undefined) throw new Error("no pieces");
    top.still = 0;
    let knocked = 0;
    for (let k = 0; k < 200; k += 1)
      knocked = Math.max(knocked, rubble.update([], 1 / 30).hard);
    expect(knocked).toBeGreaterThan(0.3);
    expect(top.at.distanceTo(low.at)).toBeGreaterThan(0.17);
    expect(Math.min(top.at.y, low.at.y)).toBeGreaterThan(0.09);
    for (let k = 0; k < 60; k += 1)
      rubble.update([walker(k * 0.05 - 1, 0, 2)], 1 / 30);
    expect(rubble.pieces.every(({ at }) => at.x <= 0.5 && at.z >= -0.5)).toBe(
      true,
    );
    // Somebody on the floor above touches nothing.
    const before = top.at.clone();
    rubble.update([{ ...walker(top.at.x, top.at.z, 2), y: 3 }], 0);
    expect(top.at.x).toBeCloseTo(before.x, 2);
  });

  it("is put back out of the house's own walls, the shortest way", () => {
    const [door] = ways;
    expect(door).toBeDefined();
    // In the wall between the kitchen and the children's room, a little to the south of its middle.
    expect(keepOut(-8, 7.05, 0.1)).toEqual([-8, 7.2]);
    expect(keepOut(-8, 6.95, 0.1)).toEqual([-8, 6.8]);
    expect(keepOut(0, 3, 0.1)).toEqual([0, 3]);
    const [east] = keepOut(-3.05, 1.2, 0.1);
    expect(east).toBeCloseTo(-3.2);
    const [west] = keepOut(-2.95, 1.2, 0.1);
    expect(west).toBeCloseTo(-2.8);
  });

  it("has the children's blocks in a wall, and answers what was knocked", () => {
    const loose = buildLoose(createRooms());
    const knock = (x: number, z: number) => {
      // (Whatever was knocked before has come to rest.)
      for (let k = 0; k < 300; k += 1) loose.update([], 1 / 30);
      let last = loose.update([], 1 / 30);
      for (let k = 0; k < 30; k += 1) {
        const next = loose.update([walker(x - 0.8 + k * 0.05, z, 1.5)], 1 / 30);
        if (next.hard > 0.1) last = next;
      }
      return last.on;
    };
    expect(knock(-6.1, 9.25)).toBe("block");
    expect(knock(3.4, -9.4)).toBe("ball");
    expect(knock(-3.2, -11.5)).toBe("clod");
    // In a few faces, for a machine that draws in software.
    const plain = buildLoose(createRooms(), false);
    const corners = (group: typeof plain.group) => {
      let sum = 0;
      group.traverse((part) => {
        if (part instanceof InstancedMesh)
          sum += part.geometry.getAttribute("position").count;
      });
      return sum;
    };
    expect(corners(plain.group)).toBeLessThan(corners(loose.group) / 4);
  });
});
