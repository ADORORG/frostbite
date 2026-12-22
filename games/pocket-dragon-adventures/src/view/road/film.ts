import { type PerspectiveCamera, Vector3 } from "three";

import { ease } from "../beast/stance.ts";
import { hill, type KartPose, middleAt, slopeAt, worldZ } from "./pose.ts";

// The camera on the road: first the film of getting in (the dusty kart and the dragon walking up to it; its bound into the seat; the pipe
// coughing black), then close behind it, swinging wide in the bends, dropping back and widening as it goes faster, and looking down the
// road at what is coming.
export interface RoadCamera {
  // Places the camera; returns the lens (degrees).
  film(
    camera: PerspectiveCamera,
    pose: KartPose,
    dt: number,
    time: number,
    shake: number,
  ): number;
  forward(): { readonly x: number; readonly z: number };
}

export function createRoadCamera(): RoadCamera {
  const eye = new Vector3();
  const look = new Vector3();
  const from = new Vector3();
  const to = new Vector3();
  let across = 0;
  let out = 4.4;
  let was = Number.NaN;
  // Behind the kart, along the road.
  const chase = (pose: KartPose, dt: number, time: number): void => {
    const step = Math.abs(pose.s - was) > 8 || Number.isNaN(was) ? 10 : dt;
    was = pose.s;
    const off = pose.x - middleAt(pose.s);
    across += (off - across) * (1 - Math.exp(-7 * step));
    const quick = Math.min(1.1, pose.speed / 1_000);
    out += (3.7 + 1.5 * quick - out) * (1 - Math.exp(-2.4 * step));
    const at = pose.s - out;
    eye.set(
      middleAt(at) + across * 0.86,
      Math.max(hill(at), hill(pose.s) - 0.5) + 1.82 + pose.high * 0.35,
      worldZ(at),
    );
    const on = pose.s + 8.5;
    look.set(
      middleAt(on) * 0.75 +
        (middleAt(pose.s) + slopeAt(pose.s) * 8.5) * 0.25 +
        across * 0.7,
      hill(on) + 0.95,
      worldZ(on),
    );
    const buzz = 0.012 * quick * quick;
    eye.x += Math.sin(time * 67) * buzz;
    eye.y += Math.sin(time * 53) * buzz;
  };
  const opening = (pose: KartPose): void => {
    const s = pose.scene;
    const { x, y, z } = pose;
    if (s < 2) {
      const t = ease(s / 2);
      eye.set(x - 3.1 + 0.6 * t, y + 0.66, z - 3.9 + 0.5 * t);
      look.set(x - 0.75 + 0.35 * t, y + 0.62, z + 0.1);
    } else if (s < 2.95) {
      const t = (s - 2) / 0.95;
      eye.set(x + 0.9, y + 1.05 + 0.3 * t, z - 3.1);
      look.set(x - 0.5 + 0.5 * t, y + 0.95, z + 0.2);
    } else {
      const t = ease((s - 2.95) / 1.5);
      eye.set(x + 2.1 - 0.4 * t, y + 1.25, z + 2.9 - 0.4 * t);
      look.set(x + 0.35, y + 1.05, z + 0.7);
    }
  };
  return {
    film(camera, pose, dt, time, shake) {
      chase(pose, dt, time);
      const s = pose.scene;
      if (s < 6) {
        const t = ease((s - 4.4) / 1.6);
        from.copy(eye);
        to.copy(look);
        opening(pose);
        eye.lerp(from, t);
        look.lerp(to, t);
      }
      camera.position.copy(eye);
      camera.position.x += Math.sin(time * 61) * shake;
      camera.position.y += Math.sin(time * 47) * shake;
      camera.lookAt(look);
      if (s > 6) camera.rotateZ(-pose.drift * 0.00018);
      return s < 6 ? 46 + 10 * ease((s - 4.4) / 1.6) : 56 + pose.speed * 0.012;
    },
    forward: () => ({ x: 0, z: -1 }),
  };
}
