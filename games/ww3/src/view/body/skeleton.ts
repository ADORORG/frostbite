import { Bone, Quaternion, Vector3 } from "three";

import type { Frame } from "./frame.ts";
import { at, joints } from "./joints.ts";

// The joints as bones, hung on each other as a frame has them.
export function skeletonOf(frame: Frame): Bone[] {
  const bones = joints.map((spec, index) => {
    const bone = new Bone();
    bone.name = spec.name;
    bone.position.copy(frame.local[index] ?? new Vector3());
    bone.quaternion.copy(frame.rest[index] ?? new Quaternion());
    return bone;
  });
  joints.forEach((spec, index) => {
    const bone = bones[index];
    const parent = spec.parent === null ? undefined : bones[at(spec.parent)];
    if (bone !== undefined && parent !== undefined) parent.add(bone);
  });
  return bones;
}
