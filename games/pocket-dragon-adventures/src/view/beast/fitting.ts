import {
  type BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  type SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from "three";

import { official } from "../dragons/rig-map.ts";
import { boneOf, restMatrix } from "./cloth.ts";

// Taking a dragon's measurements, so what it wears lies on it: its body at rest (the head, the wings and the tail left out), and where a line
// from inside it comes out through its skin. A loop laid round its neck this way rests on its shoulders and its chest whatever its shape.
export interface Lies {
  // On the skin, and the way the skin faces there (the model's frame, at rest).
  readonly at: Vector3;
  readonly out: Vector3;
  // The bones it goes with, and how much with each.
  readonly by: Pull;
}
export type Pull = ReadonlyMap<number, number>;
export interface Fitting {
  readonly body: SkinnedMesh;
  // Where a line from `from` along `way` first leaves the body, or null.
  hit(from: Vector3, way: Vector3): Lies | null;
}

const tuft = 0.022;
const edge = new Vector3();
const other = new Vector3();
const cross = new Vector3();
const reach = new Vector3();
const q = new Vector3();

// The parts of it that are wanted: told by where they are at rest, and the bone that moves them most.
export function fit(
  body: SkinnedMesh,
  wanted: (at: Vector3, bone: string) => boolean,
): Fitting {
  const { geometry } = body;
  const position = geometry.getAttribute("position");
  const joints = geometry.getAttribute("skinIndex");
  const weights = geometry.getAttribute("skinWeight");
  const index = geometry.getIndex();
  const toModel = restMatrix(body);
  const names = body.skeleton.bones.map((bone) => bone.name);
  const at: Vector3[] = [];
  const mine: boolean[] = [];
  for (let i = 0; i < position.count; i += 1) {
    at.push(
      new Vector3().fromBufferAttribute(position, i).applyMatrix4(toModel),
    );
    mine.push(wanted(at[i] ?? edge, names[boneOf(joints, weights, i)] ?? ""));
  }
  const sides: (readonly [number, number, number])[] = [];
  for (let t = 0; t < (index?.count ?? 0); t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index?.getX(t + k) ?? 0);
    if (a === undefined || b === undefined || c === undefined) continue;
    if (mine[a] === true && mine[b] === true && mine[c] === true)
      sides.push([a, b, c]);
  }
  return {
    body,
    hit(from, way) {
      const met: { far: number; out: Vector3; skin: number }[] = [];
      for (const [i, j, k] of sides) {
        const [a, b, c] = [at[i], at[j], at[k]];
        if (a === undefined || b === undefined || c === undefined) continue;
        edge.subVectors(b, a);
        other.subVectors(c, a);
        cross.crossVectors(way, other);
        const across = edge.dot(cross);
        if (Math.abs(across) < 1e-12) continue;
        reach.subVectors(from, a);
        const u = reach.dot(cross) / across;
        if (u < 0 || u > 1) continue;
        q.crossVectors(reach, edge);
        const v = way.dot(q) / across;
        if (v < 0 || u + v > 1) continue;
        const t = other.dot(q) / across;
        if (t < 1e-4) continue;
        const out = new Vector3().crossVectors(edge, other).normalize();
        if (out.dot(way) < 0) out.negate();
        met.push({ far: t, out, skin: u + v < 0.5 ? i : u > v ? j : k });
      }
      // The first it comes to, or the last of those hard by it (a tuft of fur, a spine's scale).
      const first = Math.min(...met.map((one) => one.far));
      const last = met
        .filter((one) => one.far < first + tuft)
        .reduce<(typeof met)[number] | null>(
          (most, one) => (most === null || one.far > most.far ? one : most),
          null,
        );
      if (last === null) return null;
      const by = new Map<number, number>();
      for (let k = 0; k < 4; k += 1) {
        const much = weights.getComponent(last.skin, k);
        if (much > 0) by.set(joints.getComponent(last.skin, k), much);
      }
      return {
        at: new Vector3().copy(from).addScaledVector(way, last.far),
        by,
        out: last.out,
      };
    },
  };
}

// A loop round its neck, `count` places from its front round by its left, from `nape` (the height it lies at behind) down to `front`. It is
// drawn tight: it goes straight over a hollow rather than down into it.
export function loopRound(
  fitting: Fitting,
  nape: number,
  front: number,
  middle: number,
  count: number,
): readonly Lies[] {
  const from = new Vector3();
  const way = new Vector3();
  const found = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const down = (1 + Math.cos(a)) / 2;
    from.set(0, nape + (front - nape) * down, middle);
    way.set(Math.sin(a), 0, Math.cos(a));
    let lies = fitting.hit(from, way);
    // Where its neck has already gone up into its head, a little lower.
    for (let k = 0; k < 8 && lies === null; k += 1) {
      from.y -= 0.005;
      lies = fitting.hit(from, way);
    }
    // It lies on the highest of what is just over it and just under it.
    let r = lies === null ? 0 : Math.hypot(lies.at.x, lies.at.z - middle);
    const { y } = from;
    for (const by of [-0.006, 0.006]) {
      const near = fitting.hit(from.setY(y + by), way);
      if (near !== null && near.out.y < 0.95)
        r = Math.max(r, Math.hypot(near.at.x, near.at.z - middle));
    }
    from.y = y;
    return {
      lies: lies ?? {
        at: from.clone().addScaledVector(way, 0.1),
        by: new Map<number, number>(),
        out: way.clone(),
      },
      r,
      way: way.clone(),
    };
  });
  const round = 2 * Math.cos((Math.PI * 2) / count);
  for (let pass = 0; pass < count; pass += 1)
    found.forEach((one, i) => {
      const a = found[(i + 1) % count]?.r ?? 0;
      const b = found[(i + count - 1) % count]?.r ?? 0;
      if (a + b > 0) one.r = Math.max(one.r, (round * a * b) / (a + b) - 1e-5);
    });
  // Held together, it goes mostly with the chest, and only a little with whatever moves under it, the same all along a stretch of it.
  const chest = fitting.body.skeleton.bones.findIndex(
    (bone) => bone.name === official.chest,
  );
  const share = Math.round(count / 8);
  return found.map(({ lies, r, way: along }, i) => {
    const by = new Map<number, number>([[chest, 0.7]]);
    const out = new Vector3();
    for (let k = -3; k <= 3; k += 1)
      out.add(found[(i + k + count) % count]?.lies.out ?? out);
    for (let k = -share; k <= share; k += 1)
      for (const [bone, much] of found[(i + k + count) % count]?.lies.by ?? [])
        by.set(bone, (by.get(bone) ?? 0) + (0.3 * much) / (2 * share + 1));
    return {
      at: new Vector3(along.x * r, lies.at.y, middle + along.z * r),
      by,
      out: out.normalize(),
    };
  });
}

// A shape made in the model's frame, at rest, put on the dragon's skeleton: each of its points goes with the bones given for it.
export function onSkin(
  body: SkinnedMesh,
  shape: BufferGeometry,
  goes: (vertex: number) => Pull,
): BufferGeometry {
  const toSkin = new Matrix4().copy(restMatrix(body)).invert();
  shape.applyMatrix4(toSkin);
  const count = shape.getAttribute("position").count;
  const bones: number[] = [];
  const much: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const most = [...goes(i)].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const all = most.reduce((sum, [, much_]) => sum + much_, 0);
    for (let k = 0; k < 4; k += 1) {
      const [bone, share] = most[k] ?? [0, 0];
      bones.push(bone);
      much.push(all > 0 ? share / all : k === 0 ? 1 : 0);
    }
  }
  shape.setAttribute("skinIndex", new Uint16BufferAttribute(bones, 4));
  shape.setAttribute("skinWeight", new Float32BufferAttribute(much, 4));
  return shape;
}
