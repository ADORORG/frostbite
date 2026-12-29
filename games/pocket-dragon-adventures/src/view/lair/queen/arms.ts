import { type Bone, Quaternion, Vector3 } from "three";

import type { ArmPose } from "./poses.ts";

// One of her arms, moved by where it should point rather than by angles: the shoulder, the elbow and the wrist each turn as little as they
// need to, the palm is brought round by the forearm and the wrist between them, and every finger curls at its three joints, one just after
// another. All of it eases, the hand a little behind the arm.
const fingers = ["Index", "Middle", "Ring", "Pinky"] as const;
const way = new Vector3();
const from = new Vector3();
const axis = new Vector3();
const turned = new Vector3();
const flat = new Vector3();
const roll = new Quaternion();
const upperTurn = new Quaternion();
const foreTurn = new Quaternion();
const handTurn = new Quaternion();
const undo = new Quaternion();

export interface Arm {
  update(pose: ArmPose, quick: number, time: number): void;
}

// The turn that takes `before`'s sense of `rest` to point `to`, and no more.
function carried(
  before: Quaternion,
  rest: Vector3,
  to: Vector3,
  into: Quaternion,
): Quaternion {
  from.copy(rest).applyQuaternion(before);
  return into
    .setFromUnitVectors(from, way.copy(to).normalize())
    .multiply(before);
}

export function createArm(
  bones: ReadonlyMap<string, Bone>,
  side: "Left" | "Right",
): Arm | null {
  const get = (name: string): Bone | undefined => bones.get(`${side}${name}`);
  const [upper, fore, hand, middle, index, pinky] = [
    get("Arm"),
    get("ForeArm"),
    get("Hand"),
    get("HandMiddle1"),
    get("HandIndex1"),
    get("HandPinky1"),
  ];
  if (!upper || !fore || !hand || !middle || !index || !pinky) return null;
  const sign = side === "Left" ? 1 : -1;
  const rests = {
    fore: hand.position.clone().normalize(),
    hand: middle.position.clone().normalize(),
    upper: fore.position.clone().normalize(),
  };
  // Out of her palm, at rest.
  const palm = new Vector3()
    .crossVectors(index.position.clone().sub(pinky.position), middle.position)
    .normalize()
    .multiplyScalar(-sign);
  const joints = fingers.map((finger) =>
    [1, 2, 3].flatMap((k) => get(`Hand${finger}${String(k)}`) ?? []),
  );
  const bends = joints.map((chain) => {
    const second = chain[1];
    return second === undefined
      ? new Vector3(1, 0, 0)
      : new Vector3().crossVectors(second.position, palm).normalize();
  });
  const thumb = [1, 2, 3].flatMap((k) => get(`HandThumb${String(k)}`) ?? []);
  const thumbBend = new Vector3()
    .crossVectors(
      thumb[1]?.position ?? new Vector3(0, 0, 1),
      middle.position.clone().addScaledVector(palm, 0.05),
    )
    .normalize();
  const now = {
    curl: 0.3,
    fore: new Vector3(0, -1, 0),
    hand: new Vector3(0, -1, 0),
    palm: new Vector3(0, 0, -1),
    point: 0,
    spread: 0.1,
    upper: new Vector3(0, -1, 0),
  };
  let started = false;
  return {
    update(pose, quick, time) {
      const share = started ? quick : 1;
      started = true;
      const ease = (
        key: "upper" | "fore" | "hand" | "palm",
        to: readonly [number, number, number],
        slower: number,
      ): void => {
        now[key].lerp(
          turned.set(to[0] * sign, to[1], to[2]).normalize(),
          share * slower + (share === 1 ? 1 - slower : 0),
        );
      };
      ease("upper", pose.upper, 1);
      ease("fore", pose.fore, 0.86);
      ease("hand", pose.hand, 0.72);
      ease("palm", pose.palm, 0.72);
      now.curl += (pose.curl - now.curl) * share;
      now.point += (pose.point - now.point) * share;
      now.spread += (pose.spread - now.spread) * share;
      const drift = 0.02 * Math.sin(time * 1.1 + sign);
      now.upper.y += drift * 0.03;
      carried(roll.identity(), rests.upper, now.upper, upperTurn);
      carried(upperTurn, rests.fore, now.fore, foreTurn);
      carried(foreTurn, rests.hand, now.hand, handTurn);
      // How far the palm still has to come round, about the way the hand points.
      axis.copy(now.hand).normalize();
      turned.copy(palm).applyQuaternion(handTurn);
      turned.addScaledVector(axis, -turned.dot(axis)).normalize();
      flat
        .copy(now.palm)
        .addScaledVector(axis, -now.palm.dot(axis))
        .normalize();
      const round = Math.atan2(
        from.crossVectors(turned, flat).dot(axis),
        turned.dot(flat),
      );
      foreTurn.premultiply(
        roll.setFromAxisAngle(way.copy(now.fore).normalize(), round * 0.55),
      );
      handTurn.premultiply(roll.setFromAxisAngle(axis, round));
      upper.quaternion.copy(upperTurn);
      fore.quaternion.copy(undo.copy(upperTurn).invert()).multiply(foreTurn);
      hand.quaternion.copy(undo.copy(foreTurn).invert()).multiply(handTurn);
      joints.forEach((chain, f) => {
        const bend = bends[f];
        if (bend === undefined) return;
        const pointing = f === 0 ? now.point : 0;
        // The little finger curls most, and each lives a little.
        const curl =
          now.curl * (0.82 + 0.13 * f) * (1 - pointing) -
          0.3 * pointing +
          0.035 * Math.sin(time * 1.3 + f * 0.9 + sign);
        chain.forEach((joint, k) => {
          joint.quaternion.setFromAxisAngle(
            bend,
            curl * ([0.62, 1, 0.62][k] ?? 1),
          );
          if (k === 0)
            joint.quaternion.premultiply(
              roll.setFromAxisAngle(
                palm,
                sign * (1.35 - f) * 0.2 * now.spread * -1,
              ),
            );
        });
      });
      thumb.forEach((joint, k) => {
        joint.quaternion.setFromAxisAngle(
          thumbBend,
          (0.18 + 0.32 * now.curl) * (k === 0 ? 0.6 : 0.8),
        );
      });
    },
  };
}
