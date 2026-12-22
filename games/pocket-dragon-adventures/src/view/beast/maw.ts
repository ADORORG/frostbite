import { Bone, Quaternion, Vector3 } from "three";

import type { BeastRig } from "./rig.ts";

// Where a dragon's fire comes out: between its lips, wherever they are now. The models have a bone in the middle of each lip, so on every
// one of the dragons, whatever its muzzle and however wide its jaws, this is the very middle of its open mouth; and it blows the way its
// face points, a little down.
const breathWay = new Vector3(0, -0.12, 1).normalize();
const turned = new Quaternion();
const lower = new Vector3();

export type Maw = (at: Vector3, way: Vector3) => void;

export function mawOf(rig: BeastRig): Maw {
  const lips: Bone[] = [];
  rig.root.traverse((part) => {
    if (
      part instanceof Bone &&
      (part.name === "c_lips_topx" || part.name === "c_lips_botx")
    )
      lips.push(part);
  });
  const [top, bottom] = lips;
  const { head } = rig.bones;
  const { inverse } = rig.rest(head);
  return (at, way) => {
    (top ?? head).getWorldPosition(at);
    if (bottom !== undefined) at.lerp(bottom.getWorldPosition(lower), 0.5);
    head.getWorldQuaternion(turned);
    way.copy(breathWay).applyQuaternion(turned.multiply(inverse));
  };
}
