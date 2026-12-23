import { Box3, InstancedMesh, Mesh, type Object3D, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { library } from "../src/script/books.ts";
import {
  buildShelves,
  shelfAt,
  slotOf,
  type Shelves,
} from "../src/view/world/books.ts";
import { buildFurniture } from "../src/view/world/furniture.ts";
import { buildGathered } from "../src/view/world/gather.ts";
import { floors } from "../src/view/world/house-plan.ts";
import { buildSkin } from "../src/view/world/house-skin.ts";
import {
  ends,
  lipLine,
  roofAt,
  scoopAt,
  wallLine,
} from "../src/view/world/roof.ts";
import { createRooms } from "../src/view/world/rooms.ts";
import { buildThings } from "../src/view/world/things.ts";
import { buildWonders } from "../src/view/world/wonders.ts";
import { led } from "./support/states.ts";

// Everything that stands or hangs in a room, by the box it fills in the world.
const rooms = createRooms();
let shelves: Shelves;
const parts: { readonly box: Box3; readonly name: string }[] = [];
const gather = (root: Object3D, name: string): void => {
  root.updateWorldMatrix(true, true);
  let k = 0;
  root.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return;
    k += 1;
    if (part instanceof InstancedMesh && part.count === 0) return;
    const box = new Box3().setFromObject(part, true);
    if (!box.isEmpty()) parts.push({ box, name: `${name} ${String(k)}` });
  });
};
beforeAll(() => {
  shelves = buildShelves(rooms);
  gather(shelves.group, "shelves");
  gather(buildFurniture(rooms, false).group, "furniture");
  gather(buildThings(rooms, false).group, "things");
  gather(buildWonders(rooms).group, "wonders");
  const gathered = buildGathered(16);
  gathered.update(led({ tick: 90 }), false, 3);
  for (const one of gathered.group.children) gather(one, "gathered");
}, 60_000);

describe("nothing goes through a wall", () => {
  it("keeps everything indoors inside the walls of its own room, and off the floor below", () => {
    // The walls are twenty centimetres thick, about the lines of the plan.
    const thick = 0.1;
    let checked = 0;
    const through: string[] = [];
    for (const { box, name } of parts) {
      const middle = box.getCenter(new Vector3());
      const room = floors.find(
        ({ x0, x1, z0, z1 }) =>
          middle.x > x0 && middle.x < x1 && middle.z > z0 && middle.z < z1,
      );
      if (room === undefined) continue;
      // A stretch of several things in one mesh may cross rooms (the lights of the relics); each thing is measured by its own.
      if (box.max.x - box.min.x > 9 || box.max.z - box.min.z > 14) continue;
      checked += 1;
      const over = Math.max(
        room.x0 + thick - box.min.x,
        box.max.x - (room.x1 - thick),
        room.z0 + thick - box.min.z,
        box.max.z - (room.z1 - thick),
      );
      if (over > 0.06 || box.min.y < -0.12)
        through.push(
          `${name} ${room.zone} ${over.toFixed(2)} ${box.min.y.toFixed(2)}`,
        );
    }
    expect(through).toEqual([]);
    expect(checked).toBeGreaterThan(150);
  });

  it("wraps the outside in one coat that stops under the roof, and never lays the roof's lining on its tiles", () => {
    const skin = new Box3().setFromObject(buildSkin(rooms), true);
    expect(skin.max.y).toBeLessThan(roofAt(10.4, 5) + 0.4);
    expect(skin.min.y).toBeLessThan(0);
    const wall = wallLine();
    lipLine().forEach((lip, k) => {
      const to = wall[k] ?? [0, 0];
      expect(scoopAt(lip, to, 0)).toEqual([...lip]);
      // From the edge on, the lining is a hand inside the tiles.
      const [x, y] = scoopAt(lip, to, 0.2);
      const way = Math.hypot(to[0] - lip[0], to[1] - lip[1]);
      const gone = Math.hypot(x - lip[0], y - lip[1]);
      expect(gone).toBeGreaterThan(Math.min(0.09, way * 0.5));
      expect(scoopAt(lip, to, 1)[0]).toBeCloseTo(to[0]);
    });
    expect(ends).toBeGreaterThan(12);
  });
});

describe("the shelves of real books", () => {
  const books = () =>
    shelves.group.children.filter(
      (one): one is InstancedMesh =>
        one instanceof InstancedMesh && one.name === "books",
    );

  it("stand full, every book between the ends of its shelf and none through the one above", () => {
    const [cover] = books();
    if (cover === undefined) throw new Error("no books");
    expect(cover.count).toBeGreaterThan(150);
    const box = new Box3().setFromObject(cover, true);
    expect(box.min.x).toBeGreaterThan(8.6);
    expect(box.max.x).toBeLessThan(11.3);
    expect(box.max.y).toBeLessThan(shelfAt(5));
    expect(box.min.y).toBeGreaterThan(shelfAt(0) - 0.01);
    // Those to be read stand side by side at the height of a hand.
    library.forEach((_, k) => {
      const at = slotOf(k);
      expect(at.y).toBeGreaterThan(shelfAt(2));
      expect(at.y).toBeLessThan(shelfAt(3));
    });
  });

  it("take one out of its place while it is read, and put it back", () => {
    const sizeOf = (book: number): number => {
      const [cover] = books();
      return Math.abs(cover?.instanceMatrix.getX(book) ?? 0);
    };
    const whole = sizeOf(2);
    expect(whole).toBeGreaterThan(0.1);
    shelves.update(2);
    expect(sizeOf(2)).toBe(0);
    expect(sizeOf(3)).toBeGreaterThan(0.1);
    shelves.update(3);
    expect(sizeOf(2)).toBe(whole);
    expect(sizeOf(3)).toBe(0);
    shelves.update(null);
    shelves.update(null);
    expect(sizeOf(3)).toBeGreaterThan(0.1);
  });

  it("are plain bound blocks where the picture is drawn in software", () => {
    const plain = buildShelves(rooms, 0).group.children.filter(
      ({ name }) => name === "kept",
    );
    expect(plain).toHaveLength(1);
    const [blocks] = plain;
    if (!(blocks instanceof InstancedMesh)) throw new Error("no blocks");
    expect(blocks.geometry.index?.count).toBe(36);
    expect(blocks.count).toBeGreaterThan(150);
  });
});
