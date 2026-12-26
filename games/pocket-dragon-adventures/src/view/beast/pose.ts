import { type Bone, type Object3D, Quaternion, Vector3 } from "three";

import { holdWorld, reach } from "./ik.ts";
import { type BeastRig, type BoneName, resetBeast, turn } from "./rig.ts";
import type { Stance } from "./stance.ts";

// Turns a stance into bones. The trunk first: the whole body rolls over about its middle and spins about the vertical, lifts and sinks;
// the hips rear up (sitting, standing on hind legs) and lean; the back arches and twists; the neck and head nod, turn and tilt; jaw, lids,
// eyes, ears, tail and wings follow. Then each leg reaches for its paw's place by two-bone reaching: a paw on the ground is planted where
// its stride puts it and held flat; a lifted paw hangs from its shoulder or hip and goes where the body takes it.
const axisX = new Vector3(1, 0, 0);
const axisY = new Vector3(0, 1, 0);
const axisZ = new Vector3(0, 0, 1);
// How far the head may turn from straight ahead (a real neck stops well short of looking behind), shared between neck and head.
const headReach = 1.05;

interface LegNames {
  readonly top: BoneName;
  readonly middle: BoneName;
  readonly low: BoneName;
  readonly parent: BoneName;
  readonly side: 1 | -1;
  readonly front: boolean;
}

const legs: readonly LegNames[] = [
  {
    front: true,
    low: "frontLowL",
    middle: "frontMiddleL",
    parent: "chest",
    side: 1,
    top: "frontTopL",
  },
  {
    front: true,
    low: "frontLowR",
    middle: "frontMiddleR",
    parent: "chest",
    side: -1,
    top: "frontTopR",
  },
  {
    front: false,
    low: "hindLowL",
    middle: "hindMiddleL",
    parent: "hips",
    side: 1,
    top: "hindTopL",
  },
  {
    front: false,
    low: "hindLowR",
    middle: "hindMiddleR",
    parent: "hips",
    side: -1,
    top: "hindTopR",
  },
];

const tail: readonly BoneName[] = [
  "tail0",
  "tail1",
  "tail2",
  "tail3",
  "tail4",
  "tail5",
  "tail6",
  "tail7",
];

const turnBody = new Quaternion();
const spinQ = new Quaternion();
const rootQ = new Quaternion();
const parentQ = new Quaternion();
const delta = new Quaternion();
const want = new Quaternion();
const pitch = new Quaternion();
const restTop = new Vector3();
const restLow = new Vector3();
const ground = new Vector3();
const free = new Vector3();
const offset = new Vector3();
const pole = new Vector3();
const rested = new Vector3();

// The rest position of a bone's joint in the model's frame.
function restAt(rig: BeastRig, bone: Bone, out: Vector3): Vector3 {
  out.set(0, 0, 0);
  let at: Bone | null = bone;
  const chain: Bone[] = [];
  while (at !== null && at.type === "Bone") {
    chain.unshift(at);
    at =
      at.parent !== null && at.parent.type === "Bone"
        ? (at.parent as Bone)
        : null;
  }
  const q = new Quaternion();
  for (const link of chain) {
    const rest = rig.rest(link);
    out.add(rest.position.clone().applyQuaternion(q));
    q.multiply(rest.quaternion);
  }
  return out;
}

function trunk(rig: BeastRig, s: Stance, time: number): void {
  const b = rig.bones;
  turn(rig, b.body, axisY, s.spin);
  turn(rig, b.body, axisX, s.flip);
  turnBody
    .setFromAxisAngle(axisY, s.spin)
    .multiply(spinQ.setFromAxisAngle(axisX, s.flip));
  // The body bone's position is in its parent's frame; the roll's pivot and the lift are in the model's (the same, up to the rig's own
  // turn at its root, which the official models leave square).
  const swung = rig.centre.clone().applyQuaternion(turnBody);
  b.body.position
    .add(rig.centre)
    .sub(swung)
    .add(offset.set(s.shift, s.lift - s.sink, 0).multiplyScalar(rig.size));
  turn(rig, b.hips, axisX, -s.rear);
  turn(rig, b.hips, axisZ, s.lean);
  turn(rig, b.spine, axisX, -s.arch * 0.5);
  turn(rig, b.chest, axisX, -s.arch * 0.5);
  breathe(rig, s.breath);
  turn(rig, b.spine, axisY, s.twist * 0.5);
  turn(rig, b.chest, axisY, s.twist * 0.5);
  turn(rig, b.neck, axisX, -s.neck);
  const yaw = Math.max(-headReach, Math.min(headReach, s.headYaw));
  turn(rig, b.neck, axisY, yaw * 0.4);
  turn(rig, b.head, axisY, yaw * 0.6);
  turn(rig, b.head, axisX, -s.head);
  turn(rig, b.head, axisZ, s.headRoll);
  turn(rig, b.jaw, axisX, 0.62 * Math.max(0, s.jaw));
  // The lids close as the official blink closes them, brows and all (and open a little wider than at rest when startled).
  const shut = Math.max(-0.2, Math.min(1, s.lids));
  for (const lid of rig.blink) {
    lid.bone.quaternion.slerpQuaternions(lid.open, lid.shut, shut);
    lid.bone.position.lerpVectors(lid.openAt, lid.shutAt, shut);
  }
  for (const side of ["L", "R"] as const) {
    const sign = side === "L" ? 1 : -1;
    turn(rig, b[`ear${side}`], axisY, sign * s.ears * 0.45);
    turn(
      rig,
      b[`ear${side}`],
      axisZ,
      sign * (s.ears * 0.25 + 0.06 * Math.sin(time * 0.9 + sign)),
    );
    const fold = 0.45 - s.wings;
    turn(rig, b[`wing${side}`], axisY, sign * fold * 0.9);
    turn(rig, b[`wing${side}`], axisZ, sign * (s.flap + fold * 0.25));
    turn(rig, b[`wingTip${side}`], axisY, sign * fold * 0.7);
  }
  tail.forEach((name, i) => {
    const along = i / (tail.length - 1);
    turn(rig, b[name], axisX, -(s.tailLift * 0.22 + s.tailCurl * along * 0.45));
    turn(
      rig,
      b[name],
      axisY,
      s.tailSwing * (0.16 + along * 0.1) * Math.cos(time * 0 + along * 0.8),
    );
  });
}

// The breath swells the belly a little and the ribs more; everything hung from the chest (neck, front legs, wings) keeps its own size.
export function breathe(rig: BeastRig, breath: number): void {
  if (breath === 0) return;
  const b = rig.bones;
  const belly = 1 + 0.016 * breath;
  const ribs = 1 + 0.03 * breath;
  b.spine.scale.setScalar(belly);
  // The chest swells to `ribs` in all (taking out the belly's swell where the chest hangs from it).
  b.chest.scale.setScalar(holds(b.spine, b.chest) ? ribs / belly : ribs);
  for (const hung of b.chest.children) hung.scale.setScalar(1 / ribs);
  // The rest of what hangs from the belly is kept its own size; whatever the chest itself hangs from is left to swell with it.
  for (const hung of b.spine.children)
    if (!holds(hung, b.chest)) hung.scale.setScalar(1 / belly);
}

// Whether `part` is `inner` or one of its parents.
function holds(part: Object3D, inner: Object3D): boolean {
  for (let at: Object3D | null = inner; at !== null; at = at.parent)
    if (at === part) return true;
  return false;
}

function leg(rig: BeastRig, names: LegNames, s: Stance, index: number): void {
  const paw = s.paws[index];
  if (paw === undefined) return;
  const b = rig.bones;
  const top = b[names.top];
  const low = b[names.low];
  const root = rig.root;
  root.getWorldQuaternion(rootQ);
  restAt(rig, top, restTop);
  restAt(rig, low, restLow);
  const size = rig.size;
  ground.set(
    restLow.x + names.side * paw.x * size,
    restLow.y + paw.y * size,
    restLow.z + paw.z * size,
  );
  // Hanging from the shoulder or hip: the rest reach from it, turned as its parent has turned.
  b[names.parent].getWorldQuaternion(parentQ);
  delta
    .copy(rootQ)
    .invert()
    .multiply(parentQ)
    .multiply(rig.rest(b[names.parent]).inverse);
  top.getWorldPosition(free);
  root.worldToLocal(free);
  offset
    .copy(restLow)
    .sub(restTop)
    .add(rested.set(names.side * paw.x, paw.y, paw.z).multiplyScalar(size))
    .applyQuaternion(delta);
  free.add(offset);
  ground.lerp(free, Math.max(0, Math.min(1, paw.free)));
  root.localToWorld(ground);
  pole
    .set(0, 0, names.front ? -1 : 1)
    .applyQuaternion(delta)
    .applyQuaternion(rootQ);
  reach({ end: low, middle: b[names.middle], top }, ground, pole);
  pitch.setFromAxisAngle(axisX, paw.pitch);
  want.copy(rootQ);
  if (paw.free > 0.5) want.multiply(delta);
  want
    .multiply(rig.rest(low).world)
    .premultiply(
      rootQ.clone().multiply(pitch).multiply(rootQ.clone().invert()),
    );
  holdWorld(low, want);
}

export function applyStance(rig: BeastRig, s: Stance, time: number): void {
  resetBeast(rig);
  trunk(rig, s, time);
  rig.root.updateMatrixWorld(true);
  legs.forEach((names, i) => leg(rig, names, s, i));
}

// A blink every few seconds (a tenth of a second shut), the same for both eyes.
export function blinkAt(time: number): number {
  const cycle = 3.4 + Math.sin(Math.floor(time / 3.4) * 7.1) * 1.2;
  const into = time % cycle;
  return into < 0.13 ? Math.sin((into / 0.13) * Math.PI) : 0;
}
