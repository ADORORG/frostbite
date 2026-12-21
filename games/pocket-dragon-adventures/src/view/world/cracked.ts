import { BoxGeometry, BufferGeometry, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { crackedWalls } from "../../rules/secrets.ts";

// How a cracked wall is built: heavy blocks laid in staggered courses filling its box from the floor up, and a jagged glowing crack up
// its middle on both faces.
const rowHeight = 0.375;
const rows = 8;
const blockLength = 0.6;

export interface Block {
  readonly home: Vector3;
  readonly at: Vector3;
  readonly velocity: Vector3;
  readonly spin: Vector3;
  readonly turn: Quaternion;
  readonly size: Vector3;
  readonly wall: number;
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
  const thick = metres(alongX ? box.z1 - box.z0 : box.x1 - box.x0);
  const blocks: Block[] = [];
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 === 0 ? 0 : blockLength / 2;
    for (let from = -offset; from < length; from += blockLength) {
      const start = Math.max(0, from);
      const end = Math.min(length, from + blockLength);
      if (end - start < 0.05) continue;
      const middle = (start + end) / 2;
      const home = new Vector3(
        alongX ? metres(box.x0) + middle : metres(box.x0 + box.x1) / 2,
        row * rowHeight + rowHeight / 2,
        alongX ? metres(box.z0 + box.z1) / 2 : metres(box.z0) + middle,
      );
      const size = alongX
        ? new Vector3(end - start - 0.02, rowHeight - 0.02, thick)
        : new Vector3(thick, rowHeight - 0.02, end - start - 0.02);
      blocks.push({
        at: home.clone(),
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

// A jagged crack up the middle of a wall, on both faces, glowing.
export function crackOf(wall: number): BufferGeometry {
  const box = crackedWalls[wall];
  const parts: BufferGeometry[] = [];
  if (box === undefined) return new BufferGeometry();
  const alongX = box.x1 - box.x0 > box.z1 - box.z0;
  const centre = new Vector3(
    metres(box.x0 + box.x1) / 2,
    0,
    metres(box.z0 + box.z1) / 2,
  );
  const half = metres(alongX ? box.z1 - box.z0 : box.x1 - box.x0) / 2 + 0.01;
  let along = 0;
  for (let k = 0; k < 7; k += 1) {
    const next = along + (random(wall * 9 + k) - 0.5) * 0.5;
    const y0 = 0.1 + k * 0.38;
    const dy = 0.38;
    const run = next - along;
    const piece = new BoxGeometry(0.035, Math.hypot(dy, run), 0.035);
    // Tilted so its top runs on by `run` along the wall.
    if (alongX) piece.rotateZ(-Math.atan2(run, dy));
    else piece.rotateX(Math.atan2(run, dy));
    for (const side of [-1, 1]) {
      const placed = piece.clone();
      placed.translate(
        centre.x + (alongX ? (along + next) / 2 : side * half),
        y0 + dy / 2,
        centre.z + (alongX ? side * half : (along + next) / 2),
      );
      parts.push(placed);
    }
    along = next;
  }
  return mergeGeometries(parts) ?? new BufferGeometry();
}
