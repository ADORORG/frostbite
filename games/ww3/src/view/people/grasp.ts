import { Matrix4, type Object3D, Quaternion, Vector3 } from "three";

import { reach } from "./reach.ts";

// A hand that brings a thing exactly where it goes, the right way up: to a mouth, say. What it holds is given by where its middle is wanted in
// the world and which way one side of the hand points there: the thumb's (for what is held in a fist: a glass, a carrot), the palm's (for
// what lies in it: an apple), or the fingertips' with the thumb up (for what is held between them: a piece of toast). The rest follows from the arm: the hand goes on from the forearm as straight as that allows, and the
// forearm takes the twist, as a person's does.
export interface Grasp {
  // Where what is held is wanted.
  readonly at: Vector3;
  // Where it is in the hand's own space (fingers down -y, the palm to +z).
  readonly held: Vector3;
  readonly fingers?: Vector3;
  readonly palm?: Vector3;
  // The way the elbow goes.
  readonly pole: Vector3;
  readonly thumb?: Vector3;
}

export interface Arm {
  readonly elbow: Object3D;
  readonly fore: Object3D;
  readonly shoulder: Object3D;
  // 1 for the left, -1 for the right.
  readonly side: 1 | -1;
  readonly wrist: Object3D;
}

// How far a wrist bends from the line of the forearm (radians).
const most = 1.05;
const tips = 0.7;

export function grasp(
  arm: Arm,
  { at, fingers, held, palm, pole, thumb }: Grasp,
): void {
  const { elbow, fore, shoulder, side, wrist } = arm;
  const toward = thumb ?? palm ?? fingers;
  if (toward === undefined) return;
  const wanted = toward.clone().normalize();
  const given = wanted.clone();
  const turn = new Quaternion();
  const along = new Vector3();
  const [x, y, z] = [new Vector3(), new Vector3(), new Vector3()];
  let to = at.clone();
  // The hand's turn hangs on the forearm, and the forearm on where the hand is: a few times round and they agree.
  for (let pass = 0; pass < 4; pass += 1) {
    reach(shoulder, elbow, wrist, to, pole);
    along
      .copy(wrist.getWorldPosition(y))
      .sub(elbow.getWorldPosition(z))
      .normalize();
    // Fingertips point no further from the line of the forearm than a wrist lets them.
    if (fingers !== undefined) {
      const off = along.angleTo(wanted);
      given
        .copy(along)
        .lerp(wanted, off < tips ? 1 : tips / off)
        .normalize();
      along.set(0, 1, 0);
    }
    along.addScaledVector(given, -along.dot(given));
    if (along.lengthSq() < 1e-6)
      along.set(0, 1, 0).addScaledVector(given, -given.y);
    y.copy(along).normalize().negate();
    if (fingers !== undefined) {
      x.copy(along).normalize().multiplyScalar(side);
      y.copy(given).negate();
      z.crossVectors(x, y);
    } else if (thumb === undefined) {
      z.copy(given);
      x.crossVectors(y, z);
    } else {
      x.copy(given).multiplyScalar(side);
      z.crossVectors(x, y);
    }
    turn.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
    to = at.clone().sub(held.clone().applyQuaternion(turn));
  }
  // From the elbow: first the forearm's own twist, then what is left for the wrist, no more than a wrist can.
  const own = elbow
    .getWorldQuaternion(new Quaternion())
    .invert()
    .multiply(turn);
  const twist = new Quaternion(0, own.y, 0, own.w);
  if (twist.lengthSq() < 1e-9) twist.identity();
  twist.normalize();
  const bend = twist.clone().invert().multiply(own);
  const much = 2 * Math.acos(Math.min(1, Math.abs(bend.w)));
  if (much > most) bend.slerp(new Quaternion(), 1 - most / much);
  fore.quaternion.copy(twist);
  wrist.quaternion.copy(bend);
  shoulder.updateWorldMatrix(false, true);
}
