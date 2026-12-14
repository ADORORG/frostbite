import { lidAngle } from "./head.ts";
import type { Motion } from "./motion.ts";
import type { DragonRig } from "./rig.ts";

// The actions laid over a dragon's gait: each eases in and out over its time (0 to 1) so nothing snaps.
export type Action =
  | "none"
  | "fire"
  | "roll"
  | "hop"
  | "reach"
  | "carry"
  | "hurt"
  | "cheer"
  | "sit"
  | "crouch";

// How strongly an action shows at time t: rising over its first fifth, falling over its last.
export const envelope = (t: number, rise = 0.2, fall = 0.2): number =>
  Math.max(0, Math.min(1, t / rise, (1 - t) / fall));

function fire(rig: DragonRig, t: number): void {
  const on = envelope(t, 0.12, 0.15);
  rig.face.jaw.rotation.x = 0.42 * on;
  rig.face.mouth.visible = on > 0.05;
  rig.face.mouth.scale.y = 0.2 + 0.8 * on;
  rig.head.rotation.x -= 0.18 * on;
  rig.spine.rotation.x += 0.16 * on;
  rig.chest.rotation.x -= 0.1 * on;
  rig.arms.forEach((arm, index) => {
    const side = index === 0 ? 1 : -1;
    arm.top.rotation.x += 0.45 * on;
    arm.top.rotation.z += side * 0.25 * on;
  });
  rig.wings.forEach((wing, index) => {
    const side = index === 0 ? 1 : -1;
    wing.root.rotation.y += side * 0.5 * on;
    wing.elbow.rotation.y -= side * 0.7 * on;
  });
}

function roll(rig: DragonRig, t: number): void {
  const tuck = envelope(t, 0.15, 0.15);
  rig.hips.position.y = rig.hipHeight * (0.8 + 0.25 * Math.sin(t * Math.PI));
  rig.hips.rotation.x = Math.PI * 2 * t + 0.6 * tuck;
  rig.neck.rotation.x = 0.6 * tuck;
  rig.head.rotation.x = 0.4 * tuck;
  for (const leg of rig.legs) {
    leg.top.rotation.set(-1.7 * tuck, 0, 0);
    leg.middle.rotation.x = 2.1 * tuck;
    leg.end.rotation.x = -0.4 * tuck;
  }
  rig.arms.forEach((arm, index) => {
    arm.top.rotation.set(-1.3 * tuck, 0, (index === 0 ? 0.2 : -0.2) * tuck);
    arm.middle.rotation.x = -1.9 * tuck;
  });
  rig.tail.forEach((bone, index) => {
    bone.rotation.set(index === 0 ? 1.4 * tuck : 0.32 * tuck, 0, 0);
  });
  for (const eye of rig.face.eyes)
    eye.lid.rotation.x = lidAngle(0.75 * tuck + rig.look.lid * (1 - tuck));
}

function flap(rig: DragonRig, t: number, strength: number): void {
  const beat = Math.sin(t * Math.PI * 7);
  rig.wings.forEach((wing, index) => {
    const side = index === 0 ? 1 : -1;
    wing.root.rotation.set(
      0.1,
      side * (-0.1 + 0.25 * strength),
      side * (0.2 + (0.6 + 0.6 * beat) * strength),
    );
    wing.elbow.rotation.set(0, side * 0.15, 0);
  });
}

function hop(rig: DragonRig, t: number): void {
  const up = envelope(t, 0.25, 0.3);
  flap(rig, t, up);
  for (const leg of rig.legs) {
    leg.top.rotation.x -= 0.5 * up;
    leg.middle.rotation.x += 0.7 * up;
  }
  rig.tail.forEach((bone, index) => {
    bone.rotation.x += (index === 0 ? 0.4 : 0.04) * up;
  });
}

function reachOut(rig: DragonRig, t: number): void {
  const on = envelope(t, 0.3, 0.25);
  const arm = rig.arms[0];
  rig.head.rotation.x += 0.12 * on;
  rig.spine.rotation.x += 0.12 * on;
  arm.top.rotation.set(-1.25 * on - 0.18 * (1 - on), 0.1 * on, 0.1);
  arm.middle.rotation.x = -0.25 * on - 0.4 * (1 - on);
  arm.end.rotation.x = -0.35 * on;
}

function carry(rig: DragonRig): void {
  rig.arms.forEach((arm, index) => {
    const side = index === 0 ? 1 : -1;
    arm.top.rotation.set(-0.95, side * 0.2, side * -0.25);
    arm.middle.rotation.set(-1.45, 0, 0);
    arm.end.rotation.x = 0.3;
  });
}

function hurt(rig: DragonRig, t: number): void {
  const on = envelope(t, 0.1, 0.5);
  rig.spine.rotation.x -= 0.35 * on;
  rig.head.rotation.x += 0.25 * on;
  for (const eye of rig.face.eyes)
    eye.lid.rotation.x = lidAngle(rig.look.lid + 0.5 * on);
  rig.arms.forEach((arm) => {
    arm.top.rotation.x -= 0.6 * on;
  });
}

function cheer(rig: DragonRig, t: number): void {
  const on = envelope(t, 0.2, 0.2);
  rig.face.jaw.rotation.x = 0.22 * on;
  rig.face.mouth.visible = on > 0.1;
  rig.face.mouth.scale.y = 0.6 * on;
  rig.arms.forEach((arm, index) => {
    const side = index === 0 ? 1 : -1;
    arm.top.rotation.set(-2.7 * on, 0, side * 0.4 * on);
    arm.middle.rotation.x = -0.35;
  });
  flap(rig, t, on);
  rig.head.rotation.x -= 0.2 * on;
}

// Sitting: the seat on the ground, the legs out in front with the knees up, the paws down between them, the tail curled round one side.
function sit(rig: DragonRig): void {
  rig.hips.position.y = rig.hipHeight * 0.45;
  rig.hips.rotation.set(-0.18, 0, 0);
  rig.neck.rotation.x = 0.1;
  rig.head.rotation.x = 0.1;
  rig.legs.forEach((leg, index) => {
    const side = index === 0 ? 1 : -1;
    leg.top.rotation.set(-1.4, 0, side * 0.18);
    leg.middle.rotation.x = 1.3;
    leg.end.rotation.x = 0.15;
  });
  rig.arms.forEach((arm, index) => {
    const side = index === 0 ? 1 : -1;
    arm.top.rotation.set(-0.3, 0, side * -0.05);
    arm.middle.rotation.x = -0.2;
  });
  rig.tail.forEach((bone, index) => {
    bone.rotation.set(index === 0 ? -1.1 : 0.05, index === 0 ? 0.7 : 0.28, 0);
  });
}

export function applyAction(rig: DragonRig, motion: Motion): void {
  const t = Math.max(0, Math.min(1, motion.actionT));
  switch (motion.action) {
    case "fire":
      return fire(rig, t);
    case "roll":
      return roll(rig, t);
    case "hop":
      return hop(rig, t);
    case "reach":
      return reachOut(rig, t);
    case "carry":
      return carry(rig);
    case "hurt":
      return hurt(rig, t);
    case "cheer":
      return cheer(rig, t);
    case "sit":
      return sit(rig);
    case "crouch":
    case "none":
      return;
  }
}
