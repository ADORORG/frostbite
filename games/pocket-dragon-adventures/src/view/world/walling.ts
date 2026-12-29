import { BufferGeometry, Float32BufferAttribute } from "three";

import { heightOn, spans } from "./stone.ts";

// A stretch of rock wall, bent to its own stones: a grid of quads that stand out and sink back as the picture on them does, so the light
// catches real edges and the joints are really deep. It comes back flush at its ends and its top, where it meets other walls, and leans
// out a little at its foot, where earth has banked up against it.
const metres = (mm: number): number => mm / 1000;
const near = (off: number): number => Math.max(0, Math.min(1, off / 0.28));

export interface Walling {
  // Its ends (millimetres; the room on the left of the way from one to the other), and the way out of the room.
  readonly a: readonly [number, number];
  readonly b: readonly [number, number];
  readonly out: readonly [number, number];
  // From this height to that (metres).
  readonly bottom: number;
  readonly top: number;
}

// Points from one end to the other, evenly, about `step` apart.
function spread(from: number, to: number, step: number): number[] {
  const count = Math.max(1, Math.round((to - from) / step));
  return Array.from(
    { length: count + 1 },
    (_, k) => from + ((to - from) * k) / count,
  );
}

export function reliefWall(
  { a, b, bottom, out, top }: Walling,
  step: number,
): BufferGeometry {
  const ax = metres(a[0]);
  const az = metres(a[1]);
  const bx = metres(b[0]);
  const bz = metres(b[1]);
  const length = Math.hypot(bx - ax, bz - az);
  const start = (ax + az) / spans.wall;
  // The picture runs with the world, not with the wall, so it goes on unbroken past every doorway.
  const way = bx + bz >= ax + az ? 1 : -1;
  const across = spread(0, length, step);
  const rows = spread(bottom, top, step);
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const y of rows)
    for (const along of across) {
      const u = start + (way * along) / spans.wall;
      const v = y / spans.wall;
      const ends = near(along) * near(length - along) * near(top - y);
      // (Not at its ends, where it meets the next wall round the corner.)
      const foot =
        bottom > 0
          ? 0
          : 0.07 * (1 - near(y)) * near(along) * near(length - along);
      const under = bottom > 0 ? near(y - bottom) : 1;
      const stands = heightOn("wall", u, v) * ends * under;
      const off = (y - bottom < 0.05 ? Math.max(0, stands) : stands) + foot;
      const t = along / length;
      positions.push(
        ax + (bx - ax) * t - out[0] * off,
        y,
        az + (bz - az) * t - out[1] * off,
      );
      uvs.push(u, v);
    }
  const index: number[] = [];
  const row = across.length;
  for (let j = 0; j + 1 < rows.length; j += 1)
    for (let i = 0; i + 1 < row; i += 1) {
      const k = j * row + i;
      index.push(k, k + 1, k + row + 1, k, k + row + 1, k + row);
    }
  const wall = new BufferGeometry();
  wall.setAttribute("position", new Float32BufferAttribute(positions, 3));
  wall.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  wall.setIndex(index);
  wall.computeVertexNormals();
  return wall;
}
