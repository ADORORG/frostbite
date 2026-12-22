import { PerspectiveCamera, Vector3 } from "three";

import type { Scene } from "../../encore.ts";
import { ticksPerSecond } from "../../rules/constants.ts";
import { ease } from "../beast/stance.ts";
import { giantAt } from "./giant-beats.ts";

// Up on the ancient dragon's brow, the camera goes up beside them, and round them slowly: the great head, the little one on it, the open
// roof, the stars and the moon.
const eye = new Vector3();
const look = new Vector3();
const aimer = new PerspectiveCamera();

export function aimAloft(
  camera: PerspectiveCamera,
  scene: Scene,
  hero: Vector3,
  time: number,
): void {
  const held = (scene.ticks - scene.since) / ticksPerSecond;
  const blend = ease(held / 2.2);
  const round = 0.62 + 0.55 * Math.sin(time * 0.11);
  const out = 6.6 - 1.2 * ease((held - 3) / 3);
  eye.set(
    hero.x + Math.sin(round) * out,
    Math.max(1.2, hero.y - 0.7 + 0.5 * Math.sin(time * 0.17)),
    hero.z + Math.cos(round) * out,
  );
  look.set(
    (hero.x * 2 + giantAt.x) / 3,
    hero.y - 0.15,
    (hero.z * 2 + giantAt.z) / 3,
  );
  aimer.position.copy(eye);
  aimer.lookAt(look);
  camera.position.lerp(eye, blend);
  camera.quaternion.slerp(aimer.quaternion, blend);
}
