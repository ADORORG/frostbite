import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import baked from "../world/data/core.json" with { type: "json" };
import { faced } from "../world/faced.ts";
import { heightIn, unpacked } from "../world/stone.ts";

// The shapes of the relic core: its three rings, raised out of the same height map their picture was painted from, each with walls down its
// inner and outer edges so it turns as a solid thing; the collar of split stones it is set in; the six talons closed over its heart; and
// the heart, an egg. Everything is in metres, the core's middle at 0, 0 and its face toward +z.
export const coreRadius = 1.1;
// The rings' edges, out of the radius: the centre, the middle and the outer end here.
export const edges = [0.37, 0.69, 1] as const;
// How deep the rings' walls go (the slab hides the rest).
const foot = -0.06;
const gap = 0.004;

const shape = unpacked(baked.shape);
// How far the core stands out at a point on its face.
export const coreHeight = (x: number, y: number): number =>
  heightIn(shape, (x / coreRadius + 1) / 2, (y / coreRadius + 1) / 2);

// A ring from `inner` to `outer` (out of the radius), or the disc at the centre when `inner` is 0.
export function ringShape(
  inner: number,
  outer: number,
  detail = 1,
): BufferGeometry {
  const around = Math.round((outer > 0.5 ? 220 : 140) * detail);
  const across = Math.max(3, Math.round((outer - inner) * 44 * detail));
  const at: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const near = inner === 0 ? 0.002 : inner + gap;
  const far = outer - gap;
  // Each row: how far out, and whether it is the face (its bumps are in its picture) or the foot or top of a wall.
  const rows: { r: number; wall: -1 | 0 | 1; down: boolean }[] = [];
  if (inner > 0)
    rows.push(
      { down: true, r: near, wall: -1 },
      { down: false, r: near, wall: -1 },
    );
  for (let k = 0; k <= across; k += 1)
    rows.push({
      down: false,
      r: near + ((far - near) * k) / across,
      wall: 0,
    });
  rows.push({ down: false, r: far, wall: 1 }, { down: true, r: far, wall: 1 });
  rows.forEach(({ down, r, wall }) => {
    for (let k = 0; k <= around; k += 1) {
      const a = (k / around) * Math.PI * 2;
      const x = Math.cos(a) * r * coreRadius;
      const y = Math.sin(a) * r * coreRadius;
      at.push(x, y, down ? foot : Math.max(foot, coreHeight(x, y)));
      if (wall === 0) normal.push(0, 0, 1);
      else normal.push(Math.cos(a) * wall, Math.sin(a) * wall, 0);
      uv.push((x / coreRadius + 1) / 2, (y / coreRadius + 1) / 2);
    }
  });
  const row = around + 1;
  for (let j = 0; j + 1 < rows.length; j += 1) {
    if (rows[j]?.wall !== rows[j + 1]?.wall) continue;
    for (let k = 0; k < around; k += 1) {
      const a = j * row + k;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  const ring = new BufferGeometry();
  ring.setAttribute("position", new Float32BufferAttribute(at, 3));
  ring.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  ring.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  ring.setIndex(index);
  return ring;
}

const fuzz = (n: number): number => {
  const s = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return s - Math.floor(s);
};

// The collar: wedges of rock laid round the core, each a little proud or shy of the next, their edges broken.
export function collarShape(): BufferGeometry {
  const count = 17;
  const wedges = Array.from({ length: count }, (_, k) => {
    const block = new BoxGeometry(2, 2, 1, 2, 4, 3);
    const p = block.getAttribute("position");
    const long = 0.2 + fuzz(k) * 0.07;
    const deep = 0.13 + fuzz(k + 40) * 0.07;
    const lean = (fuzz(k + 70) - 0.5) * 0.05;
    for (let i = 0; i < p.count; i += 1) {
      const w = p.getZ(i) + 0.5;
      const front = Math.max(0, w - 0.6) / 0.4;
      const u = p.getX(i) * (1 - 0.13 * front * front);
      const v = p.getY(i) * (1 - 0.1 * front * front);
      const chip = (fuzz(i * 3.7 + k * 11) - 0.5) * 0.012 * front;
      const r = 1.118 + ((u + 1) / 2) * long + chip;
      const a = ((k + 0.5 + v * 0.482) / count) * Math.PI * 2;
      p.setXYZ(
        i,
        Math.cos(a) * r,
        Math.sin(a) * r,
        foot - 0.04 + w * deep + lean * v * front + chip,
      );
    }
    return block;
  });
  const collar = faced(mergeGeometries(wedges));
  collar.computeVertexNormals();
  for (const wedge of wedges) wedge.dispose();
  return collar;
}

// Where a talon hangs from (how far out, how far forward): it opens about this.
export const knuckle = { out: 0.342, up: 0.13 } as const;
// The talon's curve, from its root in the collar, up and over, to its point on the heart: how far out, how far forward, how thick.
const curve: readonly (readonly [number, number, number])[] = [
  [0.35, 0.06, 0.05],
  [0.362, 0.15, 0.05],
  [0.35, 0.235, 0.043],
  [0.3, 0.305, 0.037],
  [0.225, 0.345, 0.029],
  [0.148, 0.342, 0.02],
  [0.09, 0.312, 0.011],
  [0.058, 0.278, 0.002],
];
const pick = (list: typeof curve, t: number, axis: 0 | 1 | 2): number => {
  const s = Math.max(0, Math.min(1, t)) * (list.length - 1);
  const k = Math.min(list.length - 2, Math.floor(s));
  const f = s - k;
  const p = (i: number): number =>
    list[Math.max(0, Math.min(list.length - 1, i))]?.[axis] ?? 0;
  const [a, b, c, d] = [p(k - 1), p(k), p(k + 1), p(k + 2)];
  return (
    b +
    0.5 *
      f *
      (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
  );
};

// All six talons as one shape, each vertex knowing which way out its own talon points (`way`) and how far along it is (`along`), so the
// material can swing them all open together.
export function talonShape(): BufferGeometry {
  const long = 34;
  const round = 14;
  const at: number[] = [];
  const way: number[] = [];
  const along: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let c = 0; c < 6; c += 1) {
    const a = Math.PI / 2 + (c * Math.PI) / 3 + Math.PI / 6;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const first = at.length / 3;
    for (let j = 0; j <= long; j += 1) {
      const t = j / long;
      const out = pick(curve, t, 0);
      const up = pick(curve, t, 1);
      const du = pick(curve, t + 0.01, 0) - pick(curve, t - 0.01, 0);
      const dv = pick(curve, t + 0.01, 1) - pick(curve, t - 0.01, 1);
      const size = Math.max(1e-6, Math.hypot(du, dv));
      // Growth rings, deep at the root and gone at the point.
      const ridged =
        1 +
        0.075 * Math.pow(Math.abs(Math.sin(t * 26 + c)), 6) * (1 - t) -
        0.03 * (1 - t);
      const thick = Math.max(0.0006, pick(curve, t, 2)) * ridged;
      for (let k = 0; k <= round; k += 1) {
        const b = (k / round) * Math.PI * 2;
        // Deeper than it is wide, with a keel along its back.
        const keel = 1 + 0.22 * Math.pow(Math.max(0, Math.cos(b)), 8);
        const over = Math.cos(b) * thick * 1.15 * keel;
        const side = Math.sin(b) * thick * 0.82;
        // The back of the curve is away from the heart.
        const o = out + (-dv / size) * -over;
        const z = up + (du / size) * -over;
        at.push(cos * o - sin * side, sin * o + cos * side, z);
        way.push(cos, sin);
        along.push(t);
        uv.push(k / round, t);
      }
    }
    const row = round + 1;
    for (let j = 0; j < long; j += 1)
      for (let k = 0; k < round; k += 1) {
        const b = first + j * row + k;
        index.push(b, b + 1, b + row, b + 1, b + row + 1, b + row);
      }
  }
  const talons = new BufferGeometry();
  talons.setAttribute("position", new Float32BufferAttribute(at, 3));
  talons.setAttribute("way", new Float32BufferAttribute(way, 2));
  talons.setAttribute("along", new Float32BufferAttribute(along, 1));
  talons.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  talons.setIndex(index);
  talons.computeVertexNormals();
  return talons;
}

// The heart: an egg standing on its end, knotted with vessels.
export const heartAt = 0.085;
export function heartShape(): BufferGeometry {
  const egg = new SphereGeometry(1, 64, 48);
  const p = egg.getAttribute("position");
  const v = new Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    const taper = 1 - 0.14 * v.y - 0.05 * v.y * v.y;
    const knot =
      1 +
      0.018 * Math.sin(v.x * 9 + v.y * 5) * Math.sin(v.y * 8 - v.z * 6) +
      0.01 * Math.sin(v.x * 21 - v.y * 17 + v.z * 13);
    p.setXYZ(
      i,
      v.x * 0.196 * taper * knot,
      v.y * 0.238 * knot,
      v.z * 0.182 * taper * knot,
    );
  }
  egg.computeVertexNormals();
  return egg;
}
