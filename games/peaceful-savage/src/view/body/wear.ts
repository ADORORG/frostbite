import { Quaternion, Vector3 } from "three";

import {
  carryBack,
  carryHead,
  carryNeck,
  inAll,
  recorded,
  straightens,
} from "./carriage.ts";
import { balls, bendsAt, hinges, placeAt, type Posture } from "./moves.ts";
import { type Rig, sides } from "./rig.ts";

// Puts a recorded posture on a body that is already posed: the back and head take both (the movement, and over it the pose's lean, the
// look, the breath); each arm, and the legs, take the pose's place where the pose has them for its own, and the movement's where it has not.
export interface Owned {
  readonly armL: number;
  readonly armR: number;
  readonly legs: number;
  // How much the eyes have the head for their own, looking at something: the recorded person was looking about at something else.
  readonly look: number;
}

export function wear(
  rig: Rig,
  posture: Posture,
  own: Owned,
  legLength: number,
  wide: number,
): void {
  const turn = new Quaternion();
  // Hands that are placed exactly want a quieter body under them; one sat down does not sway from the hips.
  const calm = Math.max(own.legs, Math.min(own.armL, own.armR) * 0.6);
  const ownOf = (name: string): number =>
    /^(hip|knee|ankle|toes)/.test(name)
      ? own.legs
      : name.endsWith("L")
        ? own.armL
        : own.armR;
  under.identity();
  for (const name of backs)
    under.multiply(turn.fromArray(posture, balls.indexOf(name) * 4));
  const upright = straightens(under);
  balls.forEach((name, ball) => {
    if (name === "neck" || name === "head") return;
    const { quaternion } = rig.joint(name);
    turn.fromArray(posture, ball * 4);
    if (isBack(name)) carryBack(turn, upright);
    if (/[LR]$/.test(name))
      quaternion.copy(turn.slerp(quaternion, ownOf(name)));
    else
      quaternion.premultiply(
        turn.slerp(level, name === "pelvis" ? calm : calm * 0.5),
      );
  });
  // A head that is looking at something is held up, level and to the front, before it turns to look; and the neck under it comes up too. How
  // both are carried is their own body's way, whoever was recorded (carriage.ts).
  back.identity();
  for (const name of backs) back.multiply(rig.joint(name).quaternion);
  turn
    .fromArray(posture, balls.indexOf("neck") * 4)
    .slerp(level, Math.max(calm * 0.5, own.look * 0.7));
  carryNeck(turn, back);
  under.copy(back).multiply(turn);
  const neck = rig.joint("neck").quaternion.premultiply(turn);
  turn.fromArray(posture, balls.indexOf("head") * 4);
  held.copy(under).multiply(turn).slerp(level, own.look);
  carryHead(held, under, recorded);
  const head = rig.joint("head").quaternion.premultiply(held);
  // And with the pose's own nod and tilt over it, still no further than a head goes.
  under.copy(back).multiply(neck);
  head.premultiply(under);
  carryHead(head, under, inAll);
  // An arm that hangs is held out a little from the side.
  for (const side of sides) {
    const { quaternion } = rig.joint(`shoulder${side}`);
    const hangs = Math.max(0, -way.set(0, -1, 0).applyQuaternion(quaternion).y);
    const out =
      (side === "L" ? wide : -wide) * hangs * hangs * (1 - ownOf(side));
    quaternion.premultiply(turn.setFromAxisAngle(way.set(0, 0, 1), out));
  }
  hinges.forEach((name, hinge) => {
    const { rotation } = rig.joint(name);
    const bent = posture[bendsAt + hinge] ?? 0;
    const mine = ownOf(name);
    const mix = (pose: number, move: number) => move + (pose - move) * mine;
    if (name.startsWith("fore")) rotation.set(0, mix(rotation.y, bent), 0);
    else
      rotation.set(
        mix(rotation.x, name.startsWith("elbow") ? -bent : bent),
        0,
        0,
      );
  });
  const { position } = rig.joint("pelvis");
  position.x += (posture[placeAt] ?? 0) * legLength * (1 - calm);
  position.z += (posture[placeAt + 1] ?? 0) * legLength * (1 - calm);
}
const backs = ["pelvis", "spine", "spine2", "chest"] as const;
const isBack = (name: string): boolean => backs.some((one) => one === name);
const level = new Quaternion();
const back = new Quaternion();
const under = new Quaternion();
const held = new Quaternion();
const way = new Vector3();
