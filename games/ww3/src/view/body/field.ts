import { Matrix4, Vector3 } from "three";

import { grows, threshold, type Element, type Grow } from "./shape.ts";

// The clay's field, computed exactly as Blender computes a metaball's: each element adds stiffness * (1 - d^2 / R^2)^3 inside its reach
// (d measured in its own frame, along a capsule's core or through an ellipsoid's radii), a negative element takes it away, and the skin
// is where the sum reaches the threshold. Each element is compiled once into the numbers this needs.
// The rotation from the body's space into an element's, row by row.
type Rows = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface Form {
  readonly element: Element;
  readonly max: readonly [number, number, number];
  readonly min: readonly [number, number, number];
  // The rotation from the body's space into the element's (row major), its centre, its capsule half-length, the inverse of its radii,
  // the inverse of its reach squared, and its signed stiffness.
  readonly rows: Rows;
  readonly centre: readonly [number, number, number];
  readonly half: number;
  readonly inverse: readonly [number, number, number];
  readonly reach: number;
  readonly stiffness: number;
}

export function compile(element: Element): Form {
  const e = new Matrix4().makeRotationFromQuaternion(element.turn).elements;
  // `e` is column major: the rotation's rows, transposed, take the body's space into the element's.
  const rows: Rows = [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]];
  const r = element.radius;
  const { x: rx, y: ry, z: rz } = element.radii;
  // How far the element reaches along one of the body's axes: its radii, turned, and its core's half-length along its own x.
  const extent = (a: number, b: number, c: number): number =>
    r * Math.hypot(a * rx, b * ry, c * rz) + element.half * Math.abs(a);
  const ex = extent(e[0], e[4], e[8]);
  const ey = extent(e[1], e[5], e[9]);
  const ez = extent(e[2], e[6], e[10]);
  const c = element.centre;
  return {
    centre: [c.x, c.y, c.z],
    element,
    half: element.half,
    inverse: [1 / rx, 1 / ry, 1 / rz],
    max: [c.x + ex, c.y + ey, c.z + ez],
    min: [c.x - ex, c.y - ey, c.z - ez],
    reach: 1 / (r * r),
    rows,
    stiffness: element.negative ? -element.stiffness : element.stiffness,
  };
}

// What one element adds at a point.
export function contribution(
  form: Form,
  x: number,
  y: number,
  z: number,
): number {
  const dx = x - form.centre[0];
  const dy = y - form.centre[1];
  const dz = z - form.centre[2];
  const m = form.rows;
  let lx = m[0] * dx + m[1] * dy + m[2] * dz;
  const ly = (m[3] * dx + m[4] * dy + m[5] * dz) * form.inverse[1];
  const lz = (m[6] * dx + m[7] * dy + m[8] * dz) * form.inverse[2];
  if (lx > form.half) lx -= form.half;
  else if (lx < -form.half) lx += form.half;
  else lx = 0;
  lx *= form.inverse[0];
  const d = 1 - (lx * lx + ly * ly + lz * lz) * form.reach;
  return d <= 0 ? 0 : form.stiffness * d * d * d;
}

// The field at a point, less the threshold: positive inside the body, negative outside.
export function fieldAt(
  forms: readonly Form[],
  x: number,
  y: number,
  z: number,
): number {
  let sum = -threshold;
  for (const form of forms) {
    if (
      x < form.min[0] ||
      y < form.min[1] ||
      z < form.min[2] ||
      x > form.max[0] ||
      y > form.max[1] ||
      z > form.max[2]
    )
      continue;
    sum += contribution(form, x, y, z);
  }
  return sum;
}

// The field's slope at a point, by central differences; it points into the body.
export function slopeAt(
  forms: readonly Form[],
  p: Vector3,
  step = 5e-4,
): Vector3 {
  return new Vector3(
    fieldAt(forms, p.x + step, p.y, p.z) - fieldAt(forms, p.x - step, p.y, p.z),
    fieldAt(forms, p.x, p.y + step, p.z) - fieldAt(forms, p.x, p.y - step, p.z),
    fieldAt(forms, p.x, p.y, p.z + step) - fieldAt(forms, p.x, p.y, p.z - step),
  ).multiplyScalar(1 / (2 * step));
}

// Moves a point onto the skin along the field's slope (a few Newton steps), staying within `most` of where it started.
export function settle(
  forms: readonly Form[],
  p: Vector3,
  steps = 2,
  most = 0.02,
): Vector3 {
  const start = p.clone();
  for (let step = 0; step < steps; step += 1) {
    const value = fieldAt(forms, p.x, p.y, p.z);
    const slope = slopeAt(forms, p);
    const length = slope.lengthSq();
    if (length < 1e-12) break;
    p.addScaledVector(slope, -value / length);
  }
  if (p.distanceTo(start) > most) p.copy(start);
  return p;
}

// The elements of one build of a body: each grown by its share of the build, and the build's own elements added.
export function grown(elements: readonly Element[], build: Grow): Element[] {
  return elements.map((one) => {
    const scale = grows.reduce(
      (sum, name) => sum + one.grow[name] * build[name],
      1,
    );
    if (scale === 1) return one;
    return one.kind === "ellipsoid"
      ? { ...one, radii: one.radii.clone().multiplyScalar(scale) }
      : { ...one, radius: one.radius * scale };
  });
}
