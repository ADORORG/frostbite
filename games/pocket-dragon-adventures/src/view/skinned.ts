import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  Vector3,
} from "three";

import { bytesOf } from "./dragons/load.ts";

// The game's own creatures, as they are packed: a shape's corners, the way each faces, its place in the picture and what it hangs from, each
// as small whole numbers; and the bones it hangs from, each where its joint is.
export interface PackedShape {
  readonly at: string;
  readonly low: readonly number[];
  readonly span: number;
  readonly facing: string;
  readonly uv: string;
  readonly bone: string;
  readonly weight: string;
  readonly index: string;
}
export interface PackedBone {
  readonly name: string;
  readonly up: number;
  readonly at: readonly number[];
}

export const placed = (at: readonly number[]): Vector3 =>
  new Vector3(at[0] ?? 0, at[1] ?? 0, at[2] ?? 0);

export function skinnedShape(from: PackedShape): BufferGeometry {
  const shape = new BufferGeometry();
  const at = new Uint16Array(bytesOf(from.at));
  const spots = new Float32Array(at.length);
  for (let i = 0; i < at.length; i += 1)
    spots[i] = (from.low[i % 3] ?? 0) + ((at[i] ?? 0) / 65535) * from.span;
  shape.setAttribute("position", new Float32BufferAttribute(spots, 3));
  const shares = (
    name: string,
    values: ArrayLike<number>,
    most: number,
    size: number,
  ): void => {
    shape.setAttribute(
      name,
      new Float32BufferAttribute(
        Float32Array.from(values, (n) => n / most),
        size,
      ),
    );
  };
  shares("normal", new Int8Array(bytesOf(from.facing)), 127, 3);
  shares("uv", new Uint16Array(bytesOf(from.uv)), 65535, 2);
  shares("skinWeight", new Uint8Array(bytesOf(from.weight)), 255, 4);
  shape.setAttribute(
    "skinIndex",
    new Uint16BufferAttribute(new Uint8Array(bytesOf(from.bone)), 4),
  );
  shape.setIndex(
    new Uint16BufferAttribute(new Uint16Array(bytesOf(from.index)), 1),
  );
  return shape;
}

// The bones, all square to it at rest; the first is the root of the rest.
export function bonesFrom(packed: readonly PackedBone[]): readonly Bone[] {
  const bones: Bone[] = [];
  packed.forEach((one, k) => {
    const bone = new Bone();
    bone.name = one.name;
    const up = packed[one.up];
    bone.position.copy(placed(one.at));
    if (up !== undefined) {
      bone.position.sub(placed(up.at));
      bones[one.up]?.add(bone);
    }
    bones[k] = bone;
  });
  return bones;
}
