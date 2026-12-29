import {
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { clay, glow } from "../clay.ts";
import { archShape, neonSign } from "./architecture.ts";

// What every start pad is built from, in the pad's own space: x across its face, y up, +z out toward its court's middle (where the
// player stands at the door), the building behind at -z. Soft shapes only: rounded boxes, capsules, domes.

export interface Pad {
  readonly group: Group;
  update(time: number): void;
}

export const still = (group: Group): Pad => ({
  group,
  update: () => undefined,
});

export function part(
  geometry: BufferGeometry,
  material: Material,
  x: number,
  y: number,
  z: number,
): Mesh {
  const made = new Mesh(geometry, material);
  made.position.set(x, y, z);
  made.castShadow = true;
  made.receiveShadow = true;
  return made;
}

export const block = (
  width: number,
  height: number,
  depth: number,
  colour: string,
  x: number,
  y: number,
  z: number,
): Mesh =>
  part(
    new RoundedBoxGeometry(width, height, depth, 3, Math.min(0.35, height / 4)),
    clay(colour, { prints: 0.08 }),
    x,
    y,
    z,
  );

export const dome = (
  radius: number,
  squash: number,
  material: Material,
  x: number,
  y: number,
  z: number,
): Mesh => {
  const made = part(
    new SphereGeometry(radius, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    material,
    x,
    y,
    z,
  );
  made.scale.y = squash;
  return made;
};

export const post = (
  radius: number,
  height: number,
  colour: string,
  x: number,
  z: number,
  y = height / 2,
): Mesh =>
  part(
    new CylinderGeometry(radius, radius * 1.1, height, 10),
    clay(colour, { prints: 0.1 }),
    x,
    y,
    z,
  );

export const pill = (
  radius: number,
  length: number,
  colour: string,
  x: number,
  y: number,
  z: number,
): Mesh =>
  part(
    new CapsuleGeometry(radius, length, 4, 10),
    clay(colour, { prints: 0.1 }),
    x,
    y,
    z,
  );

export const light = (
  radius: number,
  colour: string,
  x: number,
  y: number,
  z: number,
  strength = 2,
): Mesh =>
  part(new SphereGeometry(radius, 12, 8), glow(colour, strength), x, y, z);

// The door (a glowing arch with the dark of the doorway in it), at `z`, `width` wide, standing on `y`.
export function door(colour: string, width: number, z: number, y = 0): Group {
  const made = new Group();
  const frame = new Mesh(archShape(width, width * 1.45), glow(colour, 1.4));
  const dark = new Mesh(
    archShape(width * 0.8, width * 1.3),
    clay("#120a1c", { prints: 0 }),
  );
  frame.position.set(0, y, z);
  dark.position.set(0, y + 0.02, z + 0.02);
  made.add(frame, dark);
  return made;
}

// The pad's name in neon, `y` up.
export function sign(text: string, colour: string, y: number, z: number): Mesh {
  const made = neonSign(text, colour, Math.max(3.2, text.length * 0.3));
  made.position.set(0, y, z);
  return made;
}
