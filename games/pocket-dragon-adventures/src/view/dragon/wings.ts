import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineCurve3,
  Vector3,
} from "three";

import type { DragonLook } from "./look.ts";
import type { Materials } from "./materials.ts";
import { linear } from "./paint.ts";
import { joint, meshOf } from "./parts.ts";
import { taper, tint } from "./shapes.ts";

// A small bat wing on each side of the upper back: an arm bone to the wing's elbow, three finger bones fanning out from it, and a dark
// membrane between them with a scalloped trailing edge. The part inside the elbow rides the wing's root; the part beyond rides its elbow,
// so the wing folds at the elbow and flaps at the root.
export interface Wing {
  readonly root: Group;
  readonly elbow: Group;
}

// A flat fan of triangles from `centre` round `rim` (in order), its uv unused.
function fan(centre: Vector3, rim: readonly Vector3[]): BufferGeometry {
  const positions: number[] = [centre.x, centre.y, centre.z];
  for (const point of rim) positions.push(point.x, point.y, point.z);
  const indices: number[] = [];
  for (let i = 1; i < rim.length; i += 1) indices.push(0, i, i + 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute(
    "uv",
    new Float32BufferAttribute(
      new Array((positions.length / 3) * 2).fill(0),
      2,
    ),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The trailing edge between two finger tips, bowed in toward `toward` so the membrane hangs in scallops.
function scallop(
  from: Vector3,
  to: Vector3,
  toward: Vector3,
  steps: number,
): Vector3[] {
  const points: Vector3[] = [];
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const point = from.clone().lerp(to, t);
    points.push(point.lerp(toward, Math.sin(t * Math.PI) * 0.22));
  }
  return points;
}

function bone(from: Vector3, to: Vector3, thick: number): BufferGeometry {
  return taper(new LineCurve3(from, to), (t) => thick * (1 - 0.55 * t), 4, 6);
}

export function buildWing(
  look: DragonLook,
  kit: Materials,
  side: number,
  parent: Group,
  at: Vector3,
): Wing {
  const k = look.kind === "tiger" ? 1.45 : 0.62;
  const root = joint(`wing-${side}`, at.x, at.y, at.z, parent);
  const elbowAt = new Vector3(side * 0.08 * k, 0.035 * k, -0.025 * k);
  const elbow = joint("wing-elbow", elbowAt.x, elbowAt.y, elbowAt.z, root);
  const zero = new Vector3();
  const tips = [
    new Vector3(side * 0.095 * k, 0.085 * k, -0.02 * k),
    new Vector3(side * 0.135 * k, 0.005 * k, -0.035 * k),
    new Vector3(side * 0.09 * k, -0.075 * k, -0.03 * k),
  ];
  const bones = linear(look.wingBone);
  const thick = 0.0085 * k;
  root.add(meshOf([tint(bone(zero, elbowAt, thick * 1.3), bones)], kit.tinted));
  elbow.add(
    meshOf(
      tips.map((tip) => tint(bone(zero, tip, thick), bones)),
      kit.tinted,
    ),
  );
  // Beyond the elbow: from the first finger's tip round to the last, scalloped between them.
  const [first, middle, last] = tips;
  if (first === undefined || middle === undefined || last === undefined)
    return { elbow, root };
  const outer = fan(zero, [
    first,
    ...scallop(first, middle, zero, 5),
    ...scallop(middle, last, zero, 5),
  ]);
  // Inside the elbow: from the root along the arm to the elbow, down the last finger a way, and back to the body.
  const lastAtRoot = elbowAt.clone().add(last.clone().multiplyScalar(0.55));
  const body = new Vector3(side * 0.01, -0.07 * k, 0.01);
  const inner = fan(zero, [elbowAt, ...scallop(lastAtRoot, body, elbowAt, 5)]);
  const membrane = linear(look.wing);
  root.add(meshOf([tint(inner, membrane)], kit.membrane));
  elbow.add(meshOf([tint(outer, membrane)], kit.membrane));
  return { elbow, root };
}
