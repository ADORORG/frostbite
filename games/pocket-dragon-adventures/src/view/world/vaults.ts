import { type BufferGeometry, TorusGeometry } from "three";

import type { Box } from "../../rules/geometry.ts";
import { type RoomId, roomIds, rooms } from "../../rules/level.ts";
import { heights, quad, tile } from "./halls.ts";

// The vaults over the halls: each ceiling (cut back where a taller hall overlaps it), the flat pieces floors and ceilings are made of, and
// the stone ribs across the short span every few metres.
const metres = (mm: number): number => mm / 1000;

// The ceiling's box: the room's own, cut back wherever a taller room overlaps one of its ends.
export function ceilingBox(id: RoomId): Box {
  let box = rooms[id];
  // Nothing of a roof stands out of the cliff into the open.
  const open = rooms.outside.x1 - 200;
  if (id !== "outside" && box.x0 < open) box = { ...box, x0: open };
  for (const other of roomIds) {
    if (other === id || heights[other] <= heights[id]) continue;
    const them = rooms[other];
    const acrossX = them.x0 <= box.x0 && them.x1 >= box.x1;
    const acrossZ = them.z0 <= box.z0 && them.z1 >= box.z1;
    if (acrossX && them.z0 <= box.z0 && them.z1 > box.z0 && them.z1 < box.z1)
      box = { ...box, z0: them.z1 };
    if (acrossX && them.z1 >= box.z1 && them.z0 < box.z1 && them.z0 > box.z0)
      box = { ...box, z1: them.z0 };
    if (acrossZ && them.x0 <= box.x0 && them.x1 > box.x0 && them.x1 < box.x1)
      box = { ...box, x0: them.x1 };
    if (acrossZ && them.x1 >= box.x1 && them.x0 < box.x1 && them.x0 > box.x0)
      box = { ...box, x1: them.x0 };
  }
  return box;
}

export function flat(box: Box, y: number, up: boolean): BufferGeometry {
  const [x0, z0, x1, z1] = [
    metres(box.x0),
    metres(box.z0),
    metres(box.x1),
    metres(box.z1),
  ];
  const corners: (readonly [number, number, number])[] = up
    ? [
        [x0, y, z1],
        [x1, y, z1],
        [x1, y, z0],
        [x0, y, z0],
      ]
    : [
        [x0, y, z0],
        [x1, y, z0],
        [x1, y, z1],
        [x0, y, z1],
      ];
  return quad(
    corners,
    corners.map(([x, , z]) => [x / tile, z / tile] as const),
  );
}

// Ribs across the short span every few metres, flattened where the span is wide, each on two pilasters.
export function ribsOf(id: RoomId, pieces: BufferGeometry[]): void {
  const room = rooms[id];
  const height = heights[id];
  const alongX = room.x1 - room.x0 >= room.z1 - room.z0;
  const span = metres(alongX ? room.z1 - room.z0 : room.x1 - room.x0);
  const length = metres(alongX ? room.x1 - room.x0 : room.z1 - room.z0);
  const radius = span / 2 - 0.12;
  const rise = Math.min(radius, height - 2.4);
  const count = Math.max(1, Math.floor(length / 4.5));
  for (let i = 0; i <= count; i += 1) {
    const at = metres(alongX ? room.x0 : room.z0) + (length * i) / count;
    // (The last of the Fire Run's stands inside the cliff, not out in front of it.)
    const t = alongX ? Math.max(at, metres(rooms.outside.x1) + 0.35) : at;
    const middle = metres(
      alongX ? (room.z0 + room.z1) / 2 : (room.x0 + room.x1) / 2,
    );
    const rib = new TorusGeometry(radius, 0.16, 8, 24, Math.PI).scale(
      1,
      rise / radius,
      1.4,
    );
    rib.translate(0, height - rise, 0);
    if (alongX) rib.rotateY(Math.PI / 2).translate(t, 0, middle);
    else rib.translate(middle, 0, t);
    // The rock's picture at its true size along the arch and round it.
    const uv = rib.getAttribute("uv");
    for (let k = 0; k < uv.count; k += 1)
      uv.setXY(
        k,
        (uv.getX(k) * Math.PI * radius) / tile + t * 0.37,
        (uv.getY(k) * 1.2) / tile,
      );
    pieces.push(rib);
  }
}
