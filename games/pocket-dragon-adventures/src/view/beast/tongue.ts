import { Bone, Vector3 } from "three";

import { type BeastRig, turn } from "./rig.ts";

// The dragon's tongue: three bones in its mouth, let out over its lip and bent up or down along their length.
const names = ["tong_01x", "tong_02x", "tong_03x"] as const;
const across = new Vector3(1, 0, 0);
const ahead = new Vector3();

export function stickOut(rig: BeastRig, out: number, bend: number): void {
  if (out <= 0) return;
  names.forEach((name, k) => {
    const bone = rig.root.getObjectByName(name);
    if (!(bone instanceof Bone)) return;
    if (k === 0) {
      // Its root comes forward and down over the lip, and it grows as it does, the way a tongue does.
      const { parent } = bone;
      ahead.set(0, -0.012, 0.055).multiplyScalar(out);
      if (parent instanceof Bone)
        ahead.applyQuaternion(rig.rest(parent).inverse);
      bone.position.add(ahead);
      bone.scale.setScalar(1 + 0.75 * out);
    }
    turn(rig, bone, across, out * (k === 0 ? 0.25 : -bend * 0.7));
  });
}
