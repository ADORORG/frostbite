import { type PerspectiveCamera, Vector3 } from "three";

import type { Scene } from "../../encore.ts";
import { ease } from "../beast/stance.ts";
import { metres } from "../lair/build.ts";
import { flightBeats, flightSeconds, inFlight } from "./path.ts";
import { flightEye, flightLook, flightShot } from "./shots.ts";

// The camera on the last flight: in the hall first, low on the floor before it as it gathers itself, and looking up after it as it goes out
// by the roof; then wherever the film is. True while it has the camera.
const eye = new Vector3();
const look = new Vector3();

export function filmFlight(
  camera: PerspectiveCamera,
  scene: Scene,
  alpha: number,
  hero: Vector3,
): boolean {
  if (!inFlight(scene)) return false;
  const s = flightSeconds(scene, alpha);
  if (s >= flightBeats.out) {
    flightShot(s);
    camera.position.copy(flightEye);
    camera.lookAt(flightLook);
    return true;
  }
  const { stead } = scene;
  const [x, z] = [metres(stead.x), metres(stead.z)];
  // From the middle of the floor, so there is room; out to one side of the way it faces.
  const a = stead.face + 0.5;
  const t = ease(s / 1.6);
  eye.set(x + Math.sin(a) * 11.4, 0.7 + 0.4 * t, z + Math.cos(a) * 11.4);
  const off = Math.hypot(eye.x, eye.z + 170);
  if (off > 15.4) {
    eye.x *= 15.4 / off;
    eye.z = -170 + (eye.z + 170) * (15.4 / off);
  }
  look.set(
    x + (hero.x - x) * 0.4,
    Math.max(3.6, hero.y * 0.78),
    z + (hero.z - z) * 0.4,
  );
  camera.position.copy(eye);
  camera.lookAt(look);
  return true;
}
