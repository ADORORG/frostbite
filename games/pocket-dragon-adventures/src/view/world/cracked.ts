import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  PlaneGeometry,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";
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

// A glowing vine grown over a cracked wall, on both faces: a stem wandering along the wall and down through the crack, with leaves along
// it. Its glow says the wall is weak.
export function vineOf(wall: number): BufferGeometry {
  const box = crackedWalls[wall];
  if (box === undefined) return new BufferGeometry();
  const alongX = box.x1 - box.x0 > box.z1 - box.z0;
  const length = (alongX ? box.x1 - box.x0 : box.z1 - box.z0) / 1000;
  const half = (alongX ? box.z1 - box.z0 : box.x1 - box.x0) / 2000 + 0.035;
  const cx = (box.x0 + box.x1) / 2000;
  const cz = (box.z0 + box.z1) / 2000;
  const parts: BufferGeometry[] = [];
  const place = (along: number, y: number, side: number): Vector3 =>
    alongX
      ? new Vector3(cx - length / 2 + along, y, cz + side * half)
      : new Vector3(cx + side * half, y, cz - length / 2 + along);
  for (const side of [-1, 1]) {
    const paths = [
      Array.from({ length: 6 }, (_, k) =>
        place(
          0.1 + (k / 5) * (length - 0.2),
          2.3 + 0.35 * Math.sin(k * 1.3 + wall + side) + 0.1 * random(k + wall),
          side,
        ),
      ),
      Array.from({ length: 5 }, (_, k) =>
        place(
          length / 2 + 0.25 * Math.sin(k * 1.7 + wall),
          2.45 - k * 0.55,
          side,
        ),
      ),
    ];
    for (const path of paths) {
      const curve = new CatmullRomCurve3(path);
      parts.push(new TubeGeometry(curve, 48, 0.034, 6, false));
      for (let k = 1; k < 14; k += 1) {
        const at = curve.getPoint(k / 14);
        const size = 0.1 + random(k * 3 + wall) * 0.07;
        const leaf = new PlaneGeometry(size, size * 1.6)
          .rotateZ(random(k + side) * Math.PI)
          .rotateY(alongX ? 0 : Math.PI / 2)
          .translate(at.x, at.y, at.z);
        parts.push(leaf.toNonIndexed());
      }
    }
  }
  return (
    mergeGeometries(
      parts.map((part) => (part.index === null ? part : part.toNonIndexed())),
    ) ?? new BufferGeometry()
  );
}
