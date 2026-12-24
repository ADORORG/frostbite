import { Mesh, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { blocked } from "../src/rules/geometry.ts";
import { walls, ways } from "../src/rules/layout.ts";
import { buildHouse, sweep } from "../src/view/world/house.ts";
import { windows } from "../src/view/world/house-glass.ts";
import { floors } from "../src/view/world/house-plan.ts";
import { createRooms } from "../src/view/world/rooms.ts";

// From anywhere in the house, looking up, there is a ceiling: nobody sees the roof's tiles from under them (nor the sky, over a door's own arch), save in the office, which is open to it.
describe("every room", () => {
  it("is closed overhead, right up to its walls", () => {
    const { group } = buildHouse(createRooms(), 0);
    group.updateMatrixWorld(true);
    const roof = new Set<unknown>();
    group.traverse((one) => {
      if (one.name === "roof") roof.add(one);
    });
    expect(roof.size).toBeGreaterThan(0);
    const ray = new Raycaster();
    const open: string[] = [];
    for (const [x, z] of [
      [-7.5, 5],
      [-9.5, 2],
      [-3.8, 6],
      [-7.5, 10.5],
      [0, 3],
      [0, 10],
      [7.5, 10],
      [5, 11.5],
    ] as const) {
      expect(
        blocked({ x: x * 1000, z: z * 1000 }, walls),
        `${String(x)},${String(z)}`,
      ).toBe(false);
      for (let turn = 0; turn < 12; turn += 1)
        for (const up of [0.4, 0.5, 0.65]) {
          const a = (turn / 12) * Math.PI * 2;
          ray.set(
            new Vector3(x, 1.6, z),
            new Vector3(
              Math.sin(a) * Math.cos(up),
              Math.sin(up),
              Math.cos(a) * Math.cos(up),
            ),
          );
          const [first] = ray
            .intersectObject(group)
            .filter(({ object }) => object instanceof Mesh && object.visible);
          // (Out over the hill through the front door's own arch is no hole.)
          if (first === undefined && up < 0.41) continue;
          if (first === undefined || roof.has(first.object))
            open.push(
              `${String(x)},${String(z)} toward ${String(turn * 30)} up ${String(up)}: ${first?.object.name ?? "sky"}`,
            );
        }
    }
    expect(open).toEqual([]);
  }, 60_000);

  it("is walled up to its ceiling either side of the kitchen's great window too", () => {
    const { group } = buildHouse(createRooms(), 0);
    group.updateMatrixWorld(true);
    const from = new Vector3(-7.5, 1.6, 5);
    for (const [x, y] of [
      [-11.6, 4.35],
      [-11, 4.45],
      [-3.9, 4.45],
      [-3.4, 4.35],
    ] as const) {
      const way = new Vector3(x, y, 0).sub(from).normalize();
      const [first] = new Raycaster(from, way).intersectObject(group);
      expect(first?.object.name, String(x)).not.toBe("roof");
      expect(first?.point.z, String(x)).toBeGreaterThan(-0.2);
    }
  }, 60_000);

  it("shows its windows whole: none runs in behind a rounded corner, or into a sliding pane", () => {
    const cut: string[] = [];
    for (const [side, at, , half] of windows) {
      const back = side === "south";
      const edge = half + 0.08;
      const end = back ? 14 : side === "west" ? -12 : 12;
      const room = floors.find((floor) => {
        const along = back ? [floor.x0, floor.x1] : [floor.z0, floor.z1];
        const across = back ? [floor.z0, floor.z1] : [floor.x0, floor.x1];
        return (
          across.includes(end) && at > (along[0] ?? 0) && at < (along[1] ?? 0)
        );
      });
      if (room === undefined) throw new Error("a window in no room");
      const [from, to] = back ? [room.x0, room.x1] : [room.z0, room.z1];
      const corner = 0.09 + sweep;
      if (at - edge < from + corner || at + edge > to - corner)
        cut.push(`${side} ${at}: behind a corner`);
      for (const way of ways) {
        const middle = back ? way.z0 + way.z1 : way.x0 + way.x1;
        if (Math.abs(middle / 2_000 - end) > 0.2) continue;
        const [near, far] = back ? [way.x0, way.x1] : [way.z0, way.z1];
        if (at + edge > near / 1_000 && at - edge < far / 1_000)
          cut.push(`${side} ${at}: in a doorway`);
      }
    }
    expect(windows.length).toBeGreaterThan(4);
    expect(cut).toEqual([]);
  });
});
