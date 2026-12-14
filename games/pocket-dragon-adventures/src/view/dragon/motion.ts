import { Quaternion, Vector3 } from "three";

import { applyAction, type Action } from "./actions.ts";
import { lidAngle } from "./head.ts";
import { holdWorld, reach } from "./ik.ts";
import type { DragonRig } from "./rig.ts";

// How a dragon moves, frame by frame, in layers: the gait sets the body (upright to walk, down on all fours to run, crouched or sitting
// at rest), the feet are planted and the paws put down by two-bone reaching, the action of the moment is laid over it (fire, a roll, a
// hop, a reach, carrying eggs, a flinch, a cheer), and life goes on through all of it: breathing, blinking, looking about, the tail and
// the bandana's tails swinging.
export interface Motion {
  // Seconds, for the things that go on by themselves.
  readonly time: number;
  // How far through its stride the body is, in radians (the view adds distance walked over stride length).
  readonly stride: number;
  // Metres a second along the ground.
  readonly speed: number;
  // How hard it turns, -1 (left) to 1 (right).
  readonly lean: number;
  readonly action: Action;
  // How far through the action, 0 to 1.
  readonly actionT: number;
  // Where the head and eyes look, in radians from straight ahead (right and up are positive).
  readonly lookYaw: number;
  readonly lookPitch: number;
  // How far the body is lifted off the ground, in metres (a hop's arc).
  readonly lift: number;
}

export const restMotion: Motion = {
  action: "none",
  actionT: 0,
  lean: 0,
  lift: 0,
  lookPitch: 0,
  lookYaw: 0,
  speed: 0,
  stride: 0,
  time: 0,
};

const world = new Vector3();
const pole = new Vector3();
const facing = new Quaternion();
const runSpeed = 3.4;

// How the body carries itself at a speed: 0 standing, rising to 1 at a run (when it drops to all fours).
export const runShare = (speed: number): number =>
  Math.max(0, Math.min(1, (speed - 2.2) / (runSpeed - 2.2)));

function reset(rig: DragonRig): void {
  for (const joint of [
    rig.hips,
    rig.spine,
    rig.chest,
    rig.neck,
    rig.head,
    rig.face.jaw,
  ])
    joint.quaternion.identity();
  for (const limb of [...rig.arms, ...rig.legs])
    for (const joint of [limb.top, limb.middle, limb.end])
      joint.quaternion.identity();
  for (const wing of rig.wings) {
    wing.root.quaternion.identity();
    wing.elbow.quaternion.identity();
  }
  for (const bone of rig.tail) bone.quaternion.identity();
  rig.hips.position.set(0, rig.hipHeight, 0);
  rig.face.mouth.visible = false;
}

// A blink every few seconds, quick (a tenth of a second shut), the same for both eyes.
export function blinkAt(time: number): number {
  const cycle = 3.4 + Math.sin(Math.floor(time / 3.4) * 7.1) * 1.2;
  const into = time % cycle;
  return into < 0.12 ? Math.sin((into / 0.12) * Math.PI) : 0;
}

export function poseDragon(rig: DragonRig, motion: Motion): void {
  reset(rig);
  const tiger = rig.look.kind === "tiger";
  const scale = rig.hipHeight / 0.238;
  const run = runShare(motion.speed);
  const walk = Math.min(1, motion.speed / 1.2) * (1 - run);
  // Down on all fours: at a run, or crouched at rest.
  const down = Math.max(run, motion.action === "crouch" ? 1 : 0);
  const phase = motion.stride;
  // The body: upright, bobbing as it walks; pitched down onto all fours as it runs, bounding.
  const bob =
    Math.abs(Math.cos(phase)) * 0.014 * walk +
    Math.abs(Math.sin(phase)) * 0.03 * run;
  const height =
    rig.hipHeight * (1 - down * 0.36) -
    0.008 * walk +
    bob * scale +
    motion.lift;
  const pitch = 0.05 + 0.1 * walk + 1.12 * down;
  rig.hips.position.y = height;
  rig.hips.rotation.set(
    pitch,
    motion.lean * -0.12,
    Math.sin(phase) * 0.06 * walk + motion.lean * 0.18,
  );
  rig.spine.rotation.x = Math.sin(phase * 2) * 0.05 * run;
  // Head and neck hold the eyes level whatever the body does, and turn to look.
  rig.neck.rotation.set(-pitch * 0.62, motion.lookYaw * 0.4, 0);
  rig.head.rotation.set(
    -pitch * 0.52 - motion.lookPitch,
    motion.lookYaw * 0.6,
    -motion.lean * 0.1,
  );
  const breath = Math.sin(motion.time * 2.1);
  rig.chest.rotation.x = breath * 0.015;
  rig.root.updateMatrixWorld(true);
  rig.root.getWorldQuaternion(facing);
  // Feet: planted at the hips' width, stepping on the stride (a lifted arc as each comes forward).
  rig.legs.forEach((leg, index) => {
    const side = index === 0 ? 1 : -1;
    const own = phase + (index === 0 ? 0 : Math.PI);
    const reachOut = (0.17 * walk + 0.22 * run) * scale;
    const back = down * -0.06 * scale;
    const forward = -Math.cos(own) * reachOut + back + 0.02 * scale;
    const up = Math.max(0, Math.sin(own)) * (0.06 * walk + 0.08 * run) * scale;
    world.set(side * 0.086 * scale, up, forward);
    rig.root.localToWorld(world);
    pole.set(0, 0.2, 1).applyQuaternion(facing);
    reach(leg, world, pole);
    holdWorld(leg.end, facing);
  });
  // Arms: swinging against the legs as it walks; at a run they are front legs, reaching to the ground ahead.
  rig.arms.forEach((arm, index) => {
    const side = index === 0 ? 1 : -1;
    const own = phase + (index === 0 ? Math.PI : 0) + 0.6;
    if (down > 0.5) {
      const ahead = (0.27 - Math.cos(own) * 0.16 * run) * scale;
      const up = Math.max(0, Math.sin(own)) * 0.07 * run * scale;
      world.set(side * 0.12 * scale, up + 0.03 * scale, ahead);
      rig.root.localToWorld(world);
      pole.set(side * 0.3, 0, -1).applyQuaternion(facing);
      reach(arm, world, pole);
      holdWorld(arm.end, facing);
    } else {
      arm.top.rotation.set(-0.18 + Math.sin(own) * 0.5 * walk, 0, side * 0.14);
      arm.middle.rotation.x = -0.4 - 0.25 * walk;
      arm.end.rotation.x = 0.1;
    }
  });
  // Wings folded on the back, breathing a little.
  rig.wings.forEach((wing, index) => {
    const side = index === 0 ? 1 : -1;
    wing.root.rotation.set(0.1, side * -0.55, side * (0.25 + breath * 0.03));
    wing.elbow.rotation.set(0, side * 0.9, 0);
  });
  // The tail runs back along the ground, swinging as it goes.
  rig.tail.forEach((bone, index) => {
    const sway =
      Math.sin(motion.time * 1.6 - index * 0.55) * (0.07 + 0.08 * walk) +
      Math.sin(phase - index * 0.5) * 0.06 * run;
    if (index === 0)
      bone.rotation.set(-0.78 - pitch * 0.82 + (tiger ? 0 : 0.2), sway, 0);
    else bone.rotation.set(index < 5 ? 0.16 : index > 7 ? 0.1 : 0.01, sway, 0);
  });
  // Life: blinks, the eyes leading the head, and the bandana's tails swinging behind.
  const closed = Math.max(blinkAt(motion.time), 0);
  for (const eye of rig.face.eyes) {
    eye.ball.rotation.set(-motion.lookPitch * 0.6, motion.lookYaw * 0.6, 0);
    eye.lid.rotation.x = lidAngle(rig.look.lid + (1 - rig.look.lid) * closed);
  }
  if (rig.bandana !== null)
    rig.bandana.tails.rotation.set(
      0.25 + motion.speed * 0.12 + Math.sin(motion.time * 4.3) * 0.08,
      0,
      Math.sin(motion.time * 2.7) * 0.18,
    );
  applyAction(rig, motion);
  rig.root.updateMatrixWorld(true);
}
