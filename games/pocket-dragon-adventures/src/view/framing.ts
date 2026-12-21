import { Vector3 } from "three";

import { holoAt } from "./fx/beam.ts";
import { type Particles, sprays } from "./fx/particles.ts";
import type { Hero } from "./hero.ts";

// Small pieces of the frame that belong to the dragon: how far round the camera stands from where it faces, its hologram over the
// beam-in, and its breath of fire.

// How far round from the way the dragon faces the camera stands (radians, its left positive).
export function towardCamera(hero: Hero, eye: Vector3): number {
  const yaw = hero.yaw();
  const dx = eye.x - hero.at.x;
  const dz = eye.z - hero.at.z;
  const ahead = dx * Math.sin(yaw) - dz * Math.cos(yaw);
  const left = -dx * Math.cos(yaw) - dz * Math.sin(yaw);
  return Math.atan2(left, ahead);
}

// The hologram on the dragon's materials over the beam-in; it casts no shadow and grows no fur until it is solid.
export function showHolo(hero: Hero, since: number | null, time: number): void {
  const rig = hero.rig();
  if (rig === null) return;
  const holo = holoAt(since);
  rig.holo.holoOn.value = holo.on;
  rig.holo.holoFade.value = holo.fade;
  rig.holo.holoReveal.value = holo.reveal;
  rig.holo.holoTime.value = time;
  for (const mesh of rig.meshes)
    mesh.castShadow = holo.on < 0.5 && rig.meshes.length > 0 && mesh.visible;
}

const mouth = new Vector3();
const way = new Vector3();
const push = new Vector3();
const swirl = new Vector3();

// The dragon's breath: tongues of fire from its mouth, and where its light is (in front of the mouth); null when it is not breathing.
export function breathe(
  hero: Hero,
  fire: Particles,
  time: number,
  into: Vector3,
  smoke?: Particles,
): Vector3 | null {
  hero.mouth(mouth, way);
  // A white-hot core, the orange body of the flame round it, and cinders thrown off its edges.
  for (let k = 0; k < 2; k += 1) {
    push.copy(way).multiplyScalar(7.5 + k);
    fire.emit(mouth, push, sprays.core, 0.02);
  }
  for (let k = 0; k < 5; k += 1) {
    swirl.set(
      Math.sin(time * 41 + k) * 0.5,
      0.4,
      Math.cos(time * 37 + k) * 0.5,
    );
    push
      .copy(way)
      .multiplyScalar(6.5 + k)
      .add(swirl);
    fire.emit(mouth, push, sprays.breath, 0.06);
  }
  swirl.set(Math.sin(time * 13) * 1.4, 1.6, Math.cos(time * 11) * 1.4);
  fire.emit(
    mouth,
    push.copy(way).multiplyScalar(4).add(swirl),
    sprays.cinder,
    0.1,
  );
  // Where it lands, things roast: they smoke and spit cinders.
  into.copy(mouth).addScaledVector(way, 1.4);
  if (Math.floor(time * 20) % 2 === 0) {
    smoke?.emit(
      into,
      swirl.set(Math.sin(time * 7) * 0.3, 0.8, 0),
      sprays.smoke,
      0.3,
    );
    fire.emit(
      into,
      swirl.set(Math.sin(time * 29) * 1.2, 2.4, Math.cos(time * 23) * 1.2),
      sprays.cinder,
      0.2,
    );
  }
  return into;
}
