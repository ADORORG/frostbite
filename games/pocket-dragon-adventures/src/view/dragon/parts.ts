import {
  type BufferGeometry,
  Group,
  type Material,
  Mesh,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { Surface } from "./shapes.ts";

// Small helpers for putting a dragon together: the shapes that ride one joint in one material are merged into one mesh, so a dragon
// costs a few dozen draws, not hundreds.
export function meshOf(
  pieces: readonly BufferGeometry[],
  material: Material,
): Mesh {
  // Merging needs every piece indexed or none: pieces made without an index (an octahedron) make the rest give theirs up.
  const mixed = pieces.some((piece) => piece.index === null);
  const ready = mixed
    ? pieces.map((piece) =>
        piece.index === null ? piece : piece.toNonIndexed(),
      )
    : pieces;
  const geometry =
    ready.length === 1 ? ready[0] : mergeGeometries([...ready], false);
  if (geometry === undefined || geometry === null)
    throw new Error("A dragon part could not be put together.");
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// A joint: an empty group at a pivot, with a name to find it by.
export function joint(
  name: string,
  x: number,
  y: number,
  z: number,
  parent?: Group,
): Group {
  const group = new Group();
  group.name = name;
  group.position.set(x, y, z);
  parent?.add(group);
  return group;
}

// The point on a sculpted surface in a direction (any length; it is made a unit first), pushed out along it by `lift` metres.
export function pointOn(
  surface: Surface,
  x: number,
  y: number,
  z: number,
  lift = 0,
): Vector3 {
  const direction = new Vector3(x, y, z).normalize();
  const point = new Vector3();
  surface(direction.x, direction.y, direction.z, point);
  return point.addScaledVector(direction, lift);
}
