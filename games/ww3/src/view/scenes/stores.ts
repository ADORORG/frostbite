import { Group, Mesh, PlaneGeometry } from "three";

import { clay, glow } from "../clay.ts";
import { createFolk, type Folk } from "../folk.ts";
import { box, brawlStand, sign, stock } from "./stock.ts";
import type { Tape } from "../vhs.ts";
import { storeNames } from "../../world/street.ts";

// Inside the stores on the high street, each stocked and busy: the GM Café (a counter and its machine, cups, cakes, tables and a queue),
// the Mempool Arcade (rows of cabinets playing TAPE-369, a claw machine full of plushies, players at the sticks), the Drip Shop
// (chains on the rail, shades on the stand, tees on mannequins, rings under glass, the crown on its plinth), the Tape Rental (walls of
// tapes and the big TV) and Block Realty (a model of every home on its own plinth). Shoppers wander the aisles.

export { storeNames } from "../../world/street.ts";
const walls = ["#5a2a1f", "#1f1a4a", "#3a1f5a", "#1f3a4a", "#2a4a3a"] as const;

export interface Stores {
  readonly group: Group;
  set(store: number): void;
  update(time: number): void;
}

export function createStores(tapes: readonly Tape[]): Stores {
  const group = new Group();
  const rooms = new Map<
    number,
    { readonly room: Group; readonly folk: Folk }
  >();
  let shown = -1;
  return {
    group,
    set(store) {
      if (store === shown) return;
      shown = store;
      for (const { room } of rooms.values()) room.visible = false;
      const known = rooms.get(store);
      if (known !== undefined) {
        known.room.visible = true;
        return;
      }
      const room = new Group();
      const floor = new Mesh(
        new PlaneGeometry(13, 10),
        clay(store === 1 ? "#14102a" : "#4a3a3a", { prints: 0.05 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      room.add(
        floor,
        box(
          13,
          6,
          0.2,
          clay(walls[store] ?? "#3a1f5a", { prints: 0.06 }),
          0,
          3,
          -4.1,
        ),
      );
      for (const side of [-1, 1])
        room.add(
          box(
            0.2,
            6,
            10,
            clay(walls[store] ?? "#3a1f5a", { prints: 0.06 }),
            side * 6.5,
            3,
            0.9,
          ),
        );
      const name = sign(
        storeNames[store] ?? "",
        store % 2 === 0 ? "#ff7ab0" : "#7ff0e0",
        4,
      );
      name.position.set(0, 4.6, -3.98);
      room.add(name);
      for (const x of [-3.5, 0, 3.5])
        room.add(box(0.8, 0.08, 0.8, glow("#ffe9c0", 1.6), x, 5.6, -0.5));
      const folk = createFolk(stock(room, store, tapes), store * 3);
      folk.mesh.name = brawlStand;
      room.add(folk.mesh);
      group.add(room);
      rooms.set(store, { folk, room });
    },
    update(time) {
      rooms.get(shown)?.folk.update(time);
    },
  };
}
