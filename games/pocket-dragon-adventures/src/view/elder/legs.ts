import { type Bone, type Object3D, Quaternion, Vector3 } from "three";

import { holdWorld, type Limb, reach } from "../beast/ik.ts";
import type { Steps } from "./tread.ts";

// The ancient dragon's body over its legs: sitting, as it was sculpted; up on all four, its back level and its tail out behind; or flying,
// stretched out, its forelegs folded and its hind legs trailing. The legs reach for wherever its feet are.
export interface Carriage {
  // How far it is up off its haunches, and how far it is stretched out flying (0 to 1).
  readonly stand: number;
  readonly fly: number;
  // How its tail swings (as in its pose), and the time.
  readonly tail: number;
  readonly time: number;
  readonly steps: Steps | null;
}
// How far forward its back has gone over from the way it sits (radians).
export const pitched = (stand: number, fly: number): number =>
  0.62 * stand * (1 - fly) + 0.86 * fly;

const axisX = new Vector3(1, 0, 0);
const target = new Vector3();
const pole = new Vector3();
const spare = new Vector3();
const facing = new Quaternion();
const tipped = new Quaternion();
const foot = new Quaternion();
const above = new Quaternion();
const own = new Quaternion();
const want = new Vector3();

// From the ball of a foot back to its joint: the fore paw's wrist, and the hind foot's heel.
const wrist = { back: 0.35, up: 0.42 } as const;
const heel = { back: 1.42, up: 0.3 } as const;

interface Leg {
  readonly limb: Limb;
  readonly fore: boolean;
  readonly side: 1 | -1;
}

export function createLegs(
  group: Object3D,
  bones: ReadonlyMap<string, Bone>,
  joints: ReadonlyMap<string, Vector3>,
): (now: Carriage) => void {
  const bone = (name: string): Bone => {
    const found = bones.get(name);
    if (found === undefined) throw new Error(`it has no ${name}`);
    return found;
  };
  const legs: readonly Leg[] = (["L", "R"] as const).flatMap((s) => {
    const side = s === "L" ? 1 : -1;
    return [
      {
        fore: true,
        limb: {
          end: bone(`paw${s}`),
          middle: bone(`shin${s}`),
          top: bone(`arm${s}`),
        },
        side,
      },
      {
        fore: false,
        limb: {
          end: bone(`heel${s}`),
          middle: bone(`calf${s}`),
          top: bone(`thigh${s}`),
        },
        side,
      },
    ] as const;
  });
  const root = bone("root");
  const sits = root.position.clone();
  // Which way each length of its tail lies as it sits.
  const tail = Array.from({ length: 7 }, (_, k) => {
    const from = joints.get(`tail${String(k + 1)}`) ?? new Vector3();
    const to = joints.get(`tail${String(k + 2)}`);
    const way =
      to === undefined
        ? new Vector3(-0.25, 0, 1)
        : new Vector3().subVectors(to, from);
    return { bone: bone(`tail${String(k + 1)}`), way: way.normalize() };
  });
  return ({ fly, stand, steps, tail: swing, time }) => {
    const up = Math.max(stand, fly);
    const pitch = pitched(stand, fly);
    root.position.set(
      sits.x,
      sits.y + 1.2 * stand * (1 - fly) + 1.5 * fly + (steps?.bob ?? 0),
      sits.z - 0.45 * stand * (1 - fly) - 0.7 * fly,
    );
    root.rotation.set(pitch, 0, steps?.roll ?? 0, "YXZ");
    // Its tail: round its side as it sits; out behind it, and never still, as it goes.
    above.setFromEuler(root.rotation);
    for (const [k, { bone: joint, way }] of tail.entries()) {
      const along = k / 6;
      want
        .set(
          (0.1 + 0.42 * along) *
            Math.sin(time * (1.1 + 0.9 * fly) - along * 2.6 + swing * 0.4),
          stand * (1 - fly) * (-0.5 + 0.75 * along) +
            fly * (-0.06 + 0.2 * Math.sin(time * 1.9 - along * 2.2) * along),
          -1,
        )
        .normalize()
        .lerp(way, 1 - up)
        .normalize();
      own.setFromUnitVectors(way, want);
      joint.quaternion.copy(above).invert().multiply(own);
      if (up < 1) {
        // Its own small swing while it sits.
        spare.set(0, 1, 0);
        joint.quaternion.multiply(
          tipped.setFromAxisAngle(
            spare,
            (1 - up) * swing * 0.05 * (k + 1) * (k > 2 ? 1 : 0.3),
          ),
        );
      }
      above.copy(own);
    }
    group.updateWorldMatrix(true, true);
    group.getWorldQuaternion(facing);
    const size = group.scale.x;
    legs.forEach(({ fore, limb, side }) => {
      const index = (fore ? 0 : 2) + (side > 0 ? 0 : 1);
      const step = steps?.feet[index];
      const rests = joints.get(
        `${fore ? "paw" : "heel"}${side > 0 ? "L" : "R"}`,
      );
      if (rests === undefined) return;
      let tip = step?.tip ?? 0;
      if (step === undefined) target.copy(rests);
      else {
        // Up on its toes behind, once it stands.
        if (!fore) tip += 0.5 * stand;
        const { back, up: high } = fore ? wrist : heel;
        target.set(
          step.at.x + (fore ? 0 : -0.1 * side * (1 - stand)),
          step.at.y + high * Math.cos(tip) + back * Math.sin(tip),
          step.at.z - back * Math.cos(tip) + high * Math.sin(tip) * 0.4,
        );
        if (stand < 1 && step.at.y < 0.01 && tip < 0.01)
          target.lerp(rests, (1 - stand) ** 4);
      }
      if (fly > 0) {
        // Off the ground: the forelegs folded up against its chest, the hind ones out behind.
        const shin = Math.sin(time * 1.7 + index) * 0.06;
        limb.top.getWorldPosition(spare);
        group.worldToLocal(spare);
        if (fore) spare.add(want.set(0.12 * side, -1.05 + shin, -0.75));
        else spare.add(want.set(0.1 * side, -0.62 + shin, -1.35));
        target.lerp(spare, fly);
        tip += ((fore ? 1.5 : 1.9) - tip) * fly;
      }
      pole
        .set(0.18 * side, fly * (fore ? -0.4 : -0.5), fore ? -1 : 1)
        .applyQuaternion(facing);
      group.localToWorld(target);
      reach(limb, target, pole);
      foot.copy(facing).multiply(tipped.setFromAxisAngle(axisX, tip));
      holdWorld(limb.end, foot);
    });
    void size;
  };
}
