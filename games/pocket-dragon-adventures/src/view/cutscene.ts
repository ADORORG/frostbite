import { PerspectiveCamera, Vector3 } from "three";

import { escapeScene, ticksPerSecond } from "../rules/constants.ts";
import { exitLine, runMiddle } from "../rules/level.ts";
import type { PlayState } from "../rules/types.ts";
import { spotHero } from "../spot.ts";
import { ease } from "./beast/stance.ts";
import { aimMoment } from "./moments.ts";

// The escape's opening scene: the moment the Heart Egg leaves its nest the camera leaves the dragon and shows the Depths coming down, in
// four cuts (close on the dragon as the shrine shakes; high over the shrine as it falls; the wall onto the Fire Run bursting; a flight
// down the Fire Run as its jets and blades wake, ending on the way out), then pulls slowly back along the run to the dragon as play
// resumes. The rules hold the world still while it plays, so nothing is missed.
export const sceneSeconds = escapeScene / ticksPerSecond;
export const pullSeconds = 2.6;

const eye = new Vector3();
const look = new Vector3();
const aimer = new PerspectiveCamera();

// Where the camera is `s` seconds into the scene, for a dragon at `hero` (metres); false once the scene is over.
export function sceneShot(s: number, hero: Vector3): boolean {
  if (s < 0 || s >= sceneSeconds) return false;
  const run = (x: number): number => x / 1000;
  if (s < 1.3) {
    const k = s / 1.3;
    eye.set(hero.x + 1.1 - k * 0.3, 0.45 + k * 0.15, hero.z + 1.5 - k * 0.2);
    look.set(hero.x, 0.75 + k * 0.2, hero.z);
  } else if (s < 2.6) {
    const k = (s - 1.3) / 1.3;
    eye.set(-4.5 + k * 1.5, 5.8 - k * 0.6, -35.5 - k * 0.8);
    look.set(3.5, 1, -42);
  } else if (s < 3.8) {
    const k = (s - 2.6) / 1.2;
    eye.set(-1.5 - k * 1.2, 1.5, run(runMiddle) + 1.4);
    look.set(-8.5, 1.3, run(runMiddle));
  } else {
    const k = ease((s - 3.8) / (sceneSeconds - 3.8));
    const x = -10 + (run(exitLine) + 12 + 10) * k;
    eye.set(x, 2.4 - 0.4 * k, run(runMiddle) + 0.6);
    look.set(Math.max(run(exitLine) - 2, x - 9), 1.1, run(runMiddle));
  }
  return true;
}

// Moves the camera (already placed by the rig for play) to the scene's shot, or partway back from the scene's last shot while it pulls
// back to the dragon; leaves it alone otherwise. True while a scene has it.
export function aimCutscene(
  camera: PerspectiveCamera,
  state: PlayState,
  alpha: number,
  hero: Vector3,
): boolean {
  const filmed = aimMoment(camera, state, alpha, hero);
  spotHero(camera, hero);
  if (state.phase !== "escape") return filmed;
  const s = (state.tick - state.escapeAt + alpha) / ticksPerSecond;
  let blend = 1;
  if (!sceneShot(s, hero)) {
    const back = (s - sceneSeconds) / pullSeconds;
    if (back >= 1) return filmed;
    sceneShot(sceneSeconds - 0.001, hero);
    blend = 1 - ease(back);
  }
  aimer.position.copy(eye);
  aimer.lookAt(look);
  camera.position.lerp(eye, blend);
  camera.quaternion.slerp(aimer.quaternion, blend);
  const shake = s < sceneSeconds ? 0.02 : 0;
  camera.position.y += Math.sin(s * 37) * shake;
  camera.position.x += Math.sin(s * 29 + 1) * shake;
  return true;
}
