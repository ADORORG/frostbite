import { type Object3D, Quaternion, Vector3 } from "three";

// A limb of three joints: its top (shoulder or hip), middle (elbow or knee) and end (wrist or hock).
export interface Limb {
  readonly top: Object3D;
  readonly middle: Object3D;
  readonly end: Object3D;
}

// Two-bone reaching, for legs that plant their feet and arms that put their paws where they must go: the limb's top joint is turned so
// the middle joint lands where both bones can just reach the target, bent toward the `pole` (forward for knees, back for elbows), then the
// middle joint is turned so the end lands on the target. Everything is worked in world space and handed back to each joint's parent.
const top = new Vector3();
const middle = new Vector3();
const end = new Vector3();
const wantMiddle = new Vector3();
const toward = new Vector3();
const bend = new Vector3();
const from = new Vector3();
const to = new Vector3();
const turn = new Quaternion();
const parentTurn = new Quaternion();
const inverse = new Quaternion();

// Turns `joint` (in its parent's frame) by the world-space turn that carries direction `before` onto `after`.
function turnBy(joint: Object3D, before: Vector3, after: Vector3): void {
  if (before.lengthSq() < 1e-12 || after.lengthSq() < 1e-12) return;
  turn.setFromUnitVectors(before.normalize(), after.normalize());
  const parent = joint.parent;
  if (parent === null) {
    joint.quaternion.premultiply(turn);
  } else {
    parent.getWorldQuaternion(parentTurn);
    inverse.copy(parentTurn).invert();
    joint.quaternion
      .premultiply(parentTurn)
      .premultiply(turn)
      .premultiply(inverse);
  }
  joint.updateMatrixWorld(true);
}

export function reach(limb: Limb, target: Vector3, pole: Vector3): void {
  limb.top.updateMatrixWorld(true);
  limb.top.getWorldPosition(top);
  limb.middle.getWorldPosition(middle);
  limb.end.getWorldPosition(end);
  const upper = top.distanceTo(middle);
  const lower = middle.distanceTo(end);
  toward.subVectors(target, top);
  const span = Math.min(
    upper + lower - 1e-4,
    Math.max(Math.abs(upper - lower) + 1e-4, toward.length()),
  );
  toward.normalize();
  bend.copy(pole).addScaledVector(toward, -pole.dot(toward));
  if (bend.lengthSq() < 1e-10) bend.set(0, 0, 1);
  bend.normalize();
  const along = (upper * upper - lower * lower + span * span) / (2 * span);
  const out = Math.sqrt(Math.max(0, upper * upper - along * along));
  wantMiddle
    .copy(top)
    .addScaledVector(toward, along)
    .addScaledVector(bend, out);
  turnBy(
    limb.top,
    from.subVectors(middle, top),
    to.subVectors(wantMiddle, top),
  );
  limb.middle.getWorldPosition(middle);
  limb.end.getWorldPosition(end);
  const goal = to.copy(top).addScaledVector(toward, span);
  turnBy(limb.middle, from.subVectors(end, middle), goal.sub(middle));
}

// Sets a joint's world turn to `world` (a foot flat on the ground facing the way the body faces, say), whatever its parents are doing.
export function holdWorld(joint: Object3D, world: Quaternion): void {
  const parent = joint.parent;
  if (parent === null) {
    joint.quaternion.copy(world);
    return;
  }
  parent.updateMatrixWorld(true);
  parent.getWorldQuaternion(parentTurn);
  joint.quaternion.copy(parentTurn.invert().multiply(world));
}
