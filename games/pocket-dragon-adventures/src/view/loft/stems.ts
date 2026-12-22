import {
  BufferGeometry,
  type CatmullRomCurve3,
  Float32BufferAttribute,
  Vector3,
} from "three";

import { leafCells, leafLook } from "../world/nature.ts";

// The parts of a climbing plant, added one by one to one shape: stems along a curve, and leaves.
export class Shape {
  readonly at: number[] = [];
  readonly uv: number[] = [];
  readonly index: number[] = [];
  readonly facing: number[] = [];
  made(): BufferGeometry {
    const shape = new BufferGeometry();
    shape.setAttribute("position", new Float32BufferAttribute(this.at, 3));
    shape.setAttribute("normal", new Float32BufferAttribute(this.facing, 3));
    shape.setAttribute("uv", new Float32BufferAttribute(this.uv, 2));
    shape.setIndex(this.index);
    return shape;
  }
}

const p = new Vector3();
const side = new Vector3();
const over = new Vector3();
const way = new Vector3();
const out = new Vector3();

// A stem along a curve, as thick as `thick(t)` says; its bark runs along it, twisting.
export function stem(
  shape: Shape,
  curve: CatmullRomCurve3,
  rows: number,
  round: number,
  thick: (t: number) => number,
  seed: number,
): void {
  const from = shape.at.length / 3;
  const long = curve.getLength();
  side.set(1, 0, 0.2);
  for (let j = 0; j <= rows; j += 1) {
    const t = j / rows;
    curve.getPoint(t, p);
    curve.getTangent(t, way);
    side.addScaledVector(way, -side.dot(way)).normalize();
    over.crossVectors(way, side);
    const r = thick(t);
    for (let k = 0; k <= round; k += 1) {
      const a = (k / round) * Math.PI * 2;
      // Never quite round: ridges that wind with the stem.
      const swell = 1 + 0.16 * Math.sin(a * 2 + t * long * 2.4 + seed);
      out
        .copy(side)
        .multiplyScalar(Math.cos(a))
        .addScaledVector(over, Math.sin(a));
      shape.at.push(
        p.x + out.x * r * swell,
        p.y + out.y * r * swell,
        p.z + out.z * r * swell,
      );
      shape.facing.push(out.x, out.y, out.z);
      const about = r > 0.03 ? 1 : 0.5;
      shape.uv.push(
        (k / round) * about + t * long * 0.22 + seed,
        t * long * (r > 0.03 ? 1.6 : 2.6),
      );
      if (j === rows || k === round) continue;
      const at = from + j * (round + 1) + k;
      const next = at + round + 1;
      shape.index.push(at, next, at + 1, at + 1, next, next + 1);
    }
  }
}

// One picture from the leaf sheet on a strip that arches over: from `at` out along `reach`, its face toward `face`.
export function leaf(
  shape: Shape,
  cell: number,
  at: Vector3,
  reach: Vector3,
  face: Vector3,
  size: number,
  curl: number,
): void {
  way.copy(reach).normalize();
  side.crossVectors(way, face).normalize();
  over.crossVectors(side, way);
  const from = shape.at.length / 3;
  const rows = 3;
  for (let j = 0; j <= rows; j += 1) {
    const t = j / rows;
    for (const s of [0, 0.5, 1]) {
      const across = (s - 0.5) * size;
      // Folded a little along its rib, and drooping toward its tip.
      const lift = Math.abs(s - 0.5) * size * 0.34 - curl * size * t * t;
      p.copy(at)
        .addScaledVector(way, size * t * (1 - 0.12 * curl * t))
        .addScaledVector(side, across)
        .addScaledVector(over, lift);
      shape.at.push(p.x, p.y, p.z);
      out
        .copy(over)
        .addScaledVector(side, -(s - 0.5) * 0.9)
        .addScaledVector(way, curl * t * 0.8)
        .normalize();
      shape.facing.push(out.x, out.y, out.z);
      shape.uv.push(
        ((cell % 2) + 0.004 + 0.992 * s) / 2,
        (Math.floor(cell / 2) + 0.996 - 0.992 * t) / 2,
      );
      if (j === rows || s === 1) continue;
      const k = from + j * 3 + s * 2;
      shape.index.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
    }
  }
}

// One leaf torn off, and what it looks like.
export function fallenLeaf(): [BufferGeometry, ReturnType<typeof leafLook>] {
  const shape = new Shape();
  leaf(
    shape,
    leafCells.vine,
    new Vector3(0, 0, -0.5),
    new Vector3(0, 0, 1),
    new Vector3(0, 1, 0),
    1,
    0.2,
  );
  return [shape.made(), leafLook({})];
}
