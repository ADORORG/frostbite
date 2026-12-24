import { Matrix4, type Quaternion, Quaternion as Turn, Vector3 } from "three";

import { downAt, liftAt, type Posture } from "./moves.ts";
import { type Rig, sides } from "./rig.ts";

// Feet that stand on the ground. The hips are set so the lower foot just touches it; a foot that is down stays where it came down until it
// is lifted, whatever the body over it does; and on stairs or a slope each foot finds its own height, its leg bending to reach.
export interface Footing {
  readonly drop: number;
  readonly dt: number;
  readonly ground: (x: number, z: number) => number;
  // How much of the legs is the pose's own (sitting, jumping, flying): those feet are left where the pose has them.
  readonly own: number;
  readonly posture: Posture;
}

interface Foot {
  readonly at: Vector3;
  // How much it is set flat on the ground (0 to 1).
  flat: number;
  held: boolean;
  rise: number;
  readonly slip: Vector3;
}

const toward = (from: number, to: number, rate: number, dt: number): number =>
  from + (to - from) * (1 - Math.exp(-rate * dt));
const angle = (a: number, b: number, c: number): number =>
  Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - c * c) / (2 * a * b))));

export function createFeet(rig: Rig): (footing: Footing) => void {
  const j = (name: string) => rig.joint(name);
  const pelvis = j("pelvis");
  const legs = sides.map((side) => {
    const hip = j(`hip${side}`);
    const knee = j(`knee${side}`);
    const ankle = j(`ankle${side}`);
    const toes = j(`toes${side}`);
    const sole =
      rig.legLength + hip.position.y + knee.position.y + ankle.position.y;
    return {
      ankle,
      ankleAt: new Vector3(),
      ankleTurn: new Turn(),
      foot: {
        at: new Vector3(),
        flat: 0,
        held: false,
        rise: 0,
        slip: new Vector3(),
      } satisfies Foot as Foot,
      hip,
      hipAt: new Vector3(),
      hipTurn: new Turn(),
      knee,
      kneeAt: new Vector3(),
      shin: ankle.position.length(),
      sole,
      thigh: knee.position.length(),
      toeSole: sole + toes.position.y,
      toes,
      toesAt: new Vector3(),
    };
  });
  type Leg = (typeof legs)[number];
  const long = Math.max(...legs.map(({ shin, thigh }) => shin + thigh));
  const [point, body, was, turn, inverse] = [
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Turn(),
    new Turn(),
  ];
  const [along, aside, bone, x, y, z] = [
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
  ];
  const basis = new Matrix4();
  let known = false;

  // Where a leg's joints are, in the body's own frame, as it is posed.
  function follow(leg: Leg): void {
    leg.hipAt
      .copy(leg.hip.position)
      .applyQuaternion(pelvis.quaternion)
      .add(pelvis.position);
    leg.hipTurn.copy(pelvis.quaternion).multiply(leg.hip.quaternion);
    leg.kneeAt
      .copy(leg.knee.position)
      .applyQuaternion(leg.hipTurn)
      .add(leg.hipAt);
    turn.copy(leg.hipTurn).multiply(leg.knee.quaternion);
    leg.ankleAt.copy(leg.ankle.position).applyQuaternion(turn).add(leg.kneeAt);
    leg.ankleTurn.copy(turn).multiply(leg.ankle.quaternion);
    leg.toesAt
      .copy(leg.toes.position)
      .applyQuaternion(leg.ankleTurn)
      .add(leg.ankleAt);
  }
  const under = (
    from: Vector3,
    by: Quaternion,
    down: number,
    ahead: number,
  ): number => from.y + point.set(0, -down, ahead).applyQuaternion(by).y;
  // The lowest of a foot's heel, ball and toe.
  function lowest(leg: Leg): number {
    const heel = under(leg.ankleAt, leg.ankleTurn, leg.sole, -leg.sole * 0.6);
    turn.copy(leg.ankleTurn).multiply(leg.toes.quaternion);
    return Math.min(
      heel,
      under(leg.toesAt, turn, leg.toeSole, 0),
      under(leg.toesAt, turn, leg.toeSole, leg.sole * 0.7),
    );
  }

  // Bends a leg so its ankle comes to `to` (in the body's own frame), the knee going the way it already goes, the foot turned as it was.
  function step(leg: Leg, to: Vector3): void {
    along.copy(to).sub(leg.hipAt);
    const far = Math.min(
      Math.max(along.length(), long * 0.2),
      (leg.thigh + leg.shin) * 0.9985,
    );
    along.normalize();
    aside.set(0, 0, 1).applyQuaternion(leg.hipTurn);
    aside.addScaledVector(along, -aside.dot(along)).normalize();
    const atHip = angle(leg.thigh, far, leg.shin);
    bone
      .copy(along)
      .multiplyScalar(Math.cos(atHip))
      .addScaledVector(aside, Math.sin(atHip));
    y.copy(bone).negate();
    z.copy(aside).addScaledVector(bone, -aside.dot(bone)).normalize();
    x.crossVectors(y, z);
    leg.hipTurn.setFromRotationMatrix(basis.makeBasis(x, y, z));
    leg.hip.quaternion
      .copy(inverse.copy(pelvis.quaternion).invert())
      .multiply(leg.hipTurn);
    leg.knee.rotation.set(Math.PI - angle(leg.thigh, leg.shin, far), 0, 0);
    turn.copy(leg.hipTurn).multiply(leg.knee.quaternion).invert();
    leg.ankle.quaternion.copy(turn).multiply(leg.ankleTurn);
  }

  return ({ drop, dt, ground, own, posture }) => {
    const { root } = rig;
    const yaw = root.rotation.y;
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    // Carried far in a frame (a cut, a new place): nothing is held over from before.
    body.set(root.position.x, 0, root.position.z);
    const cut = !known || body.distanceTo(was) > 0.6;
    was.copy(body);
    known = true;
    for (const leg of legs) follow(leg);
    const high = legs.map(({ ankleAt }) => ankleAt.y);
    const lows = legs.map(lowest);
    // Up or down, so that the lower foot is as far off the ground as it was when this was recorded.
    const shift = (posture[liftAt] ?? 0) * long - Math.min(...lows);
    const free = 1 - own;
    pelvis.position.y += (shift + drop) * free;
    // Getting down to sit, or up again, no foot goes through the floor on the way.
    if (own > 0.03 && own < 0.97) {
      for (const leg of legs) follow(leg);
      pelvis.position.y -= Math.min(0, ...legs.map(lowest)) * own;
    }
    const heights = legs.map(({ ankleAt }) =>
      ground(
        body.x + ankleAt.x * cos + ankleAt.z * sin,
        body.z - ankleAt.x * sin + ankleAt.z * cos,
      ),
    );
    const low = Math.min(...heights);
    root.position.y = cut ? low : toward(root.position.y, low, 18, dt);
    legs.forEach((leg, index) => {
      const { ankleAt, foot } = leg;
      const rise = Math.max(
        -0.3,
        Math.min(long * 0.45, (heights[index] ?? low) - root.position.y),
      );
      foot.rise = cut ? rise : toward(foot.rise, rise, 22, dt);
      // In the world, flat: where this foot would be, and how far it is kept from there.
      const [wx, wz] = [
        body.x + ankleAt.x * cos + ankleAt.z * sin,
        body.z - ankleAt.x * sin + ankleAt.z * cos,
      ];
      const down = (posture[downAt + index] ?? 0) > 0.5 && own < 0.3;
      if (cut) {
        foot.held = false;
        foot.slip.set(0, 0, 0);
      }
      if (foot.held) {
        // Up on the ball of the foot, it is the toes that stay: the ankle goes where the step takes it.
        const heel = (high[index] ?? 0) + shift - leg.sole;
        const gives = Math.max(0, Math.min(1, heel / (long * 0.05) - 0.4));
        foot.at.x = toward(foot.at.x, wx, 14 * gives, dt);
        foot.at.z = toward(foot.at.z, wz, 14 * gives, dt);
        foot.slip.set(foot.at.x - wx, 0, foot.at.z - wz);
      }
      if (foot.held && (!down || foot.slip.length() > long * 0.14))
        foot.held = false;
      else if (!foot.held && down && foot.slip.length() < long * 0.03) {
        foot.held = true;
        foot.at.set(wx + foot.slip.x, 0, wz + foot.slip.z);
      }
      if (!foot.held) foot.slip.multiplyScalar(Math.exp(-11 * dt));
      foot.flat = cut ? Number(down) : toward(foot.flat, Number(down), 16, dt);
      // Both feet are on the ground, not only the lower; and one that has to be moved to stand is lifted there, not slid.
      const settle =
        ((lows[index] ?? 0) + shift) * foot.flat -
        (foot.held ? 0 : foot.slip.length() * 0.3 * foot.flat);
      point.set(
        ankleAt.x + foot.slip.x * cos - foot.slip.z * sin,
        (high[index] ?? 0) + shift + foot.rise - settle,
        ankleAt.z + foot.slip.x * sin + foot.slip.z * cos,
      );
      if (free < 0.02) return;
      const planted = aside.clone().copy(point);
      follow(leg);
      step(leg, planted.lerp(leg.ankleAt, own));
    });
  };
}
