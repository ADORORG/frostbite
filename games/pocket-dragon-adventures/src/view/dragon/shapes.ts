import {
  BufferAttribute,
  BufferGeometry,
  type Curve,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  QuadraticBezierCurve3,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";

// The shapes the dragons are sculpted from, all made in code (the game's frame can load no model files). Every shape carries the same
// four attributes (position, normal, uv and a colour per corner) so the parts that ride one joint can be merged into one mesh.

// Where a sculpted ball's surface lies in a direction: the direction is a unit vector, and the point is written into `out`.
export type Surface = (x: number, y: number, z: number, out: Vector3) => void;

const white = [1, 1, 1] as const;

// Gives a shape a colour per corner (white unless given), so it can share a material that tints by corner colour.
export function tint(
  geometry: BufferGeometry,
  colour: readonly [number, number, number] = white,
): BufferGeometry {
  const count = geometry.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) colours.set(colour, i * 3);
  geometry.setAttribute("color", new BufferAttribute(colours, 3));
  return geometry;
}

// Smooths the normals where a sphere's seam and poles repeat a point, so a sculpted ball shows no crease.
export function weldNormals(geometry: BufferGeometry): BufferGeometry {
  geometry.computeVertexNormals();
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const sums = new Map<string, Vector3>();
  const key = (i: number): string =>
    `${Math.round(position.getX(i) * 1e5)},${Math.round(position.getY(i) * 1e5)},${Math.round(position.getZ(i) * 1e5)}`;
  for (let i = 0; i < position.count; i += 1) {
    const sum = sums.get(key(i)) ?? new Vector3();
    sum.x += normal.getX(i);
    sum.y += normal.getY(i);
    sum.z += normal.getZ(i);
    sums.set(key(i), sum);
  }
  for (let i = 0; i < position.count; i += 1) {
    const sum = sums.get(key(i));
    if (sum === undefined) continue;
    sum.normalize();
    normal.setXYZ(i, sum.x, sum.y, sum.z);
  }
  normal.needsUpdate = true;
  return geometry;
}

// A ball sculpted by `surface`: a sphere whose seam runs down the back (so the face, at u = 0.5, never meets it), each corner moved to
// where the surface lies in its direction. Its uv is the sphere's, so a picture painted by direction lands where it should.
export function sculpted(
  surface: Surface,
  columns: number,
  rows: number,
): BufferGeometry {
  const geometry = new SphereGeometry(1, columns, rows, Math.PI * 1.5);
  const position = geometry.getAttribute("position");
  const at = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    surface(position.getX(i), position.getY(i), position.getZ(i), at);
    position.setXYZ(i, at.x, at.y, at.z);
  }
  return tint(weldNormals(geometry));
}

// An ellipsoid's surface, with radii along x, y and z.
export const ellipsoid =
  (rx: number, ry: number, rz: number): Surface =>
  (x, y, z, out) =>
    out.set(x * rx, y * ry, z * rz);

// A bump on a ball: how far (0 to 1) a direction lies inside a round patch about `centre` (a unit vector), `width` the patch's angular
// half-width in radians, falling off smoothly to nothing at its edge.
export function patch(
  x: number,
  y: number,
  z: number,
  centre: Vector3,
  width: number,
): number {
  const cos = x * centre.x + y * centre.y + z * centre.z;
  const angle = Math.acos(Math.max(-1, Math.min(1, cos)));
  if (angle >= width) return 0;
  const t = 1 - angle / width;
  return t * t * (3 - 2 * t);
}

// A tube along a curve whose radius changes along it (`radius(t)`, t from 0 at the start to 1 at the end), squashed to `flat` across, with
// a rounded cap where the radius is not nothing. Its uv runs round the tube (u) and along it (v).
export function taper(
  curve: Curve<Vector3>,
  radius: (t: number) => number,
  lengthSegments: number,
  radialSegments: number,
  flat = 1,
  caps = true,
): BufferGeometry {
  const closed = "closed" in curve && curve.closed === true;
  const frames = curve.computeFrenetFrames(lengthSegments, closed);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const centre = new Vector3();
  const point = new Vector3();
  for (let i = 0; i <= lengthSegments; i += 1) {
    const t = i / lengthSegments;
    curve.getPointAt(t, centre);
    const normal = frames.normals[i] ?? new Vector3(1, 0, 0);
    const binormal = frames.binormals[i] ?? new Vector3(0, 0, 1);
    const r = radius(t);
    for (let j = 0; j <= radialSegments; j += 1) {
      const a = (j / radialSegments) * Math.PI * 2;
      point
        .copy(centre)
        .addScaledVector(normal, Math.cos(a) * r * flat)
        .addScaledVector(binormal, Math.sin(a) * r);
      positions.push(point.x, point.y, point.z);
      uvs.push(j / radialSegments, t);
    }
  }
  const ring = radialSegments + 1;
  for (let i = 0; i < lengthSegments; i += 1)
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * ring + j;
      const b = a + ring;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  // Caps: a point just past each end, fanned to its ring.
  const capEnd = (end: 0 | 1): void => {
    const r = radius(end);
    if (!caps || closed || r <= 0.0005) return;
    const tangent = curve.getTangentAt(end);
    curve.getPointAt(end, centre);
    centre.addScaledVector(tangent, end === 0 ? -r * 0.6 : r * 0.6);
    const tip = positions.length / 3;
    positions.push(centre.x, centre.y, centre.z);
    uvs.push(0.5, end);
    const base = end === 0 ? 0 : lengthSegments * ring;
    for (let j = 0; j < radialSegments; j += 1)
      if (end === 0) indices.push(tip, base + j + 1, base + j);
      else indices.push(tip, base + j, base + j + 1);
  };
  capEnd(0);
  capEnd(1);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return tint(geometry);
}

// A tuft of fur: a pointed, gently curved lock from `base` to `tip`, bowed toward `bend`, `thick` across at its root, coloured from
// `root` to `end` along its length.
export function clump(
  base: Vector3,
  tip: Vector3,
  bend: Vector3,
  thick: number,
  root: readonly [number, number, number],
  end: readonly [number, number, number],
  segments = 6,
): BufferGeometry {
  const control = base.clone().lerp(tip, 0.5).add(bend);
  const curve = new QuadraticBezierCurve3(base, control, tip);
  const geometry = taper(
    curve,
    (t) =>
      thick *
      Math.pow(1 - t, 0.7) *
      (0.62 + 0.38 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.9)),
    segments,
    7,
  );
  const uv = geometry.getAttribute("uv");
  const colour = geometry.getAttribute("color");
  for (let i = 0; i < uv.count; i += 1) {
    const t = uv.getY(i);
    colour.setXYZ(
      i,
      root[0] + (end[0] - root[0]) * t,
      root[1] + (end[1] - root[1]) * t,
      root[2] + (end[2] - root[2]) * t,
    );
  }
  return geometry;
}

// Moves a shape by a matrix made of a position, a turn (Euler angles in radians) and a scale.
export function placed(
  geometry: BufferGeometry,
  position: readonly [number, number, number],
  turn: readonly [number, number, number] = [0, 0, 0],
  scale: readonly [number, number, number] = [1, 1, 1],
): BufferGeometry {
  const matrix = new Matrix4().compose(
    new Vector3(...position),
    new Quaternion().setFromEuler(new Euler(turn[0], turn[1], turn[2])),
    new Vector3(...scale),
  );
  geometry.applyMatrix4(matrix);
  return geometry;
}
