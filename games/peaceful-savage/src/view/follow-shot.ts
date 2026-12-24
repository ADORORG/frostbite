import type { Vector3 } from "three";

import { type CameraFrame, forward, type Shot } from "./shots.ts";

// The shots of walking about: behind the lead, and lifted to see the gold thread ahead. In a room there is no room to stand back: close behind
// them, a little over their shoulder, through a wider lens to see it all.

export function followShot(frame: CameraFrame, head: Vector3): Shot {
  const { inside = false, lead } = frame;
  const h = lead.height;
  // Back and up a little more for each of the family walking with the lead, so none of them stands between the camera and the lead.
  const near = frame.group.filter(
    (one) => one.at.distanceTo(lead.at) < 4,
  ).length;
  const looking = (far: number): Vector3 =>
    head.clone().add(forward(lead.yaw).multiplyScalar(far));
  if (inside)
    return {
      distance: Math.max(1.75, h * 1.2) + near * 0.16,
      flex: true,
      fov: 56 + near,
      height: h * 1.02 + 0.14 + near * 0.1,
      look: looking(1.5).setY(lead.at.y + h * 0.7),
      swing: 0,
    };
  return {
    distance: Math.max(2.4, h * 1.85) + near * 0.55,
    flex: true,
    fov: 50 + near * 1.5,
    height: h * 1.1 + 0.18 + near * 0.35,
    look: looking(1.6 + near * 0.35),
    swing: 0,
  };
}

export function visionShot(frame: CameraFrame, head: Vector3): Shot {
  const { inside = false, lead } = frame;
  const h = lead.height;
  return {
    distance: h * (inside ? 1.7 : 2.5),
    fov: inside ? 60 : 54,
    height: h * (inside ? 1.35 : 1.7),
    look: head.clone().add(forward(lead.yaw).multiplyScalar(3.2)),
    swing: 0,
  };
}
