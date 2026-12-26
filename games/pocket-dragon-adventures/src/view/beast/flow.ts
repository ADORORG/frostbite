import { type Bone, Quaternion, Vector3 } from "three";

import type { BeastRig, BoneName } from "./rig.ts";

// Follow-through: whatever pose the dragon is put in, its body gets there the way a body does. Each joint rides a spring of its own toward
// where the pose wants it, worked out in the world and from the hips outward, so a turn starts in the trunk and runs out through the neck
// to the head, along the tail to its tip and out along the wings and ears, each arriving a little after the last, swinging a little past
// and settling. It takes the corners off the clips' straight lines between poses and off every change from one idle to the next.
interface Joint {
  readonly name: BoneName;
  // How quickly it follows (swings a second) and how soon it stops swinging (1 not at all past the mark, near 0 for ever).
  readonly pace: number;
  readonly settle: number;
}

const joint = (name: BoneName, pace: number, settle: number): Joint => ({
  name,
  pace,
  settle,
});

const joints: readonly Joint[] = [
  joint("body", 3.4, 0.95),
  joint("hips", 3.2, 0.9),
  joint("spine", 3, 0.85),
  joint("chest", 2.8, 0.8),
  joint("neck", 2.6, 0.75),
  joint("head", 2.5, 0.68),
  joint("jaw", 7, 0.9),
  joint("earL", 3, 0.42),
  joint("earR", 3, 0.42),
  joint("earTipL", 2.6, 0.4),
  joint("earTipR", 2.6, 0.4),
  joint("wingL", 2.6, 0.55),
  joint("wingR", 2.6, 0.55),
  joint("wingTipL", 2.2, 0.42),
  joint("wingTipR", 2.2, 0.42),
  joint("tail0", 2.8, 0.75),
  joint("tail1", 2.7, 0.7),
  joint("tail2", 2.6, 0.64),
  joint("tail3", 2.5, 0.58),
  joint("tail4", 2.45, 0.54),
  joint("tail5", 2.4, 0.5),
  joint("tail6", 2.35, 0.46),
  joint("tail7", 2.3, 0.42),
];

export interface Flow {
  // Moves the rig's joints on toward the pose it is in now, over `dt` seconds; `amount` of it shows (0 leaves the pose as it is).
  apply(rig: BeastRig, dt: number, amount: number): void;
  // Forgets how it was moving (the next pose is taken as it is).
  rest(): void;
}

// A joint left farther behind than this (radians) is pulled on harder, the farther the harder, so it never trails off; and a jump farther
// than `lost` is a new place, not a move.
const slack = 0.45;
const lost = 2.6;

const parentTurn = new Quaternion();
const wanted = new Quaternion();
const off = new Quaternion();
const step = new Quaternion();
const axis = new Vector3();
const rate = new Vector3();

// The turn from `from` to `to` the short way round, as an axis times its angle.
function between(from: Quaternion, to: Quaternion, out: Vector3): number {
  off.copy(from).invert().premultiply(to);
  if (off.w < 0) off.set(-off.x, -off.y, -off.z, -off.w);
  const s = Math.hypot(off.x, off.y, off.z);
  if (s < 1e-7) {
    out.set(0, 0, 0);
    return 0;
  }
  const angle = 2 * Math.atan2(s, off.w);
  out.set(off.x, off.y, off.z).multiplyScalar(angle / s);
  return angle;
}

export function createFlow(): Flow {
  const states = joints.map((one) => ({
    at: new Quaternion(),
    one,
    spin: new Vector3(),
  }));
  let moving = false;
  const follow = (
    state: (typeof states)[number],
    dt: number,
    fresh: boolean,
  ): void => {
    if (fresh || between(state.at, wanted, axis) > lost) {
      state.at.copy(wanted);
      state.spin.set(0, 0, 0);
      return;
    }
    const steps = Math.min(10, Math.max(1, Math.ceil(dt * 120)));
    const h = Math.min(dt, 0.1) / steps;
    for (let k = 0; k < steps; k += 1) {
      const pull = 1 + (between(state.at, wanted, axis) / slack) ** 2;
      const pace = Math.PI * 2 * state.one.pace * Math.sqrt(pull);
      state.spin
        .addScaledVector(axis, pace * pace * h)
        .multiplyScalar(1 / (1 + 2 * state.one.settle * pace * h));
      const turned = rate.copy(state.spin).multiplyScalar(h).length();
      if (turned > 1e-9)
        state.at.premultiply(
          step.setFromAxisAngle(rate.divideScalar(turned), turned),
        );
    }
    state.at.normalize();
  };
  return {
    apply(rig, dt, amount) {
      if (amount <= 0) {
        moving = false;
        return;
      }
      const fresh = !moving;
      moving = true;
      for (const state of states) {
        const bone: Bone = rig.bones[state.one.name];
        if (bone.parent === null) continue;
        bone.parent.getWorldQuaternion(parentTurn);
        wanted.copy(parentTurn).multiply(bone.quaternion);
        follow(state, dt, fresh);
        // Back into its parent's frame, as much of it as shows.
        off.copy(parentTurn).invert().multiply(state.at);
        bone.quaternion.slerp(off, Math.min(1, amount));
      }
    },
    rest() {
      moving = false;
    },
  };
}
