import { BoxGeometry, BufferGeometry, Quaternion, Vector3 } from "three";

import { crackedWalls } from "../../rules/secrets.ts";
import { faced } from "./faced.ts";

// What a weak wall comes down as: heavy pieces of split rock in rough courses filling its place from the floor up, none of a size. Until
// then it is the hall's own wall with a fault in it (`fault.ts`), and these wait behind it.
const rowHeight = 0.375;
const rows = 8;
const blockLength = 0.6;
// How thick it is, and how far into the nook behind the hall's own wall it stands (metres).
const thick = 0.5;
const setBack = 0.24;
// Which way (x, z) each wall's pieces fly when it breaks: into its nook, away from where it was hit.
export const into: readonly (readonly [number, number])[] = [
  [-1, 0],
  [0, 1],
  [1, 0],
];

export interface Block {
  readonly home: Vector3;
  readonly at: Vector3;
  readonly velocity: Vector3;
  readonly spin: Vector3;
  readonly turn: Quaternion;
  readonly size: Vector3;
  readonly wall: number;
  // Seconds before it starts to fall once the wall gives way.
  delay: number;
}

const metres = (mm: number): number => mm / 1000;
export const random = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function blocksOf(wall: number): Block[] {
  const box = crackedWalls[wall];
  if (box === undefined) return [];
  const alongX = box.x1 - box.x0 > box.z1 - box.z0;
  const length = metres(alongX ? box.x1 - box.x0 : box.z1 - box.z0);
  const [ix, iz] = into[wall] ?? [0, 0];
  const blocks: Block[] = [];
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 === 0 ? 0 : blockLength / 2;
    for (let from = -offset; from < length; from += blockLength) {
      const uneven = (at: number): number =>
        at <= 0 || at >= length
          ? at
          : at + (random(at * 7 + row * 3 + wall) - 0.5) * 0.26;
      const start = Math.max(0, uneven(from));
      const end = Math.min(length, uneven(from + blockLength));
      if (end - start < 0.05) continue;
      const middle = (start + end) / 2;
      const home = new Vector3(
        (alongX ? metres(box.x0) + middle : metres(box.x0 + box.x1) / 2) +
          ix * setBack,
        row * rowHeight + rowHeight / 2,
        (alongX ? metres(box.z0 + box.z1) / 2 : metres(box.z0) + middle) +
          iz * setBack,
      );
      const size = alongX
        ? new Vector3(end - start - 0.02, rowHeight - 0.02, thick)
        : new Vector3(thick, rowHeight - 0.02, end - start - 0.02);
      blocks.push({
        at: home.clone(),
        delay: 0,
        home,
        size,
        spin: new Vector3(),
        turn: new Quaternion(),
        velocity: new Vector3(),
        wall,
      });
    }
  }
  return blocks;
}

// One piece of the wall, a metre each way before it is sized: split rock, all flat broken faces, its corners gone.
export function blockShape(): BufferGeometry {
  const shape = new BoxGeometry(1, 1, 1, 4, 3, 3);
  const at = shape.getAttribute("position");
  const point = new Vector3();
  for (let i = 0; i < at.count; i += 1) {
    point.fromBufferAttribute(at, i);
    const key = (k: number): number =>
      random(
        Math.round(point.x * 40) * 3.1 +
          Math.round(point.y * 40) * 7.7 +
          Math.round(point.z * 40) * 1.3 +
          k * 19,
      );
    const [a, b, c] = [key(0), key(1), key(2)];
    const sides = [point.x, point.y, point.z].filter(
      (side) => Math.abs(side) > 0.49,
    ).length;
    // Where two or three faces meet, the corner is knocked back.
    point.multiplyScalar(1 - (sides - 1) * (0.03 + 0.12 * a));
    point.x += (b - 0.5) * 0.11;
    point.y += (c - 0.5) * 0.12;
    point.z += (a - 0.5) * 0.11;
    at.setXYZ(i, point.x, point.y, point.z);
  }
  // Not joined at its edges, so every face catches the light by itself.
  const split = faced(shape, 0.5);
  split.computeVertexNormals();
  return split;
}
