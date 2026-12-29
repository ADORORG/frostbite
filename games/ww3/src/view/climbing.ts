import { Vector3 } from "three";

import { summit, trail } from "../rules/road/climb.ts";
import type { Shot } from "./camera.ts";
import type { Scene3 } from "./scene3.ts";
import { trailPoint } from "./scenes/mountain.ts";
import { face } from "./scenes/mountain-terrain.ts";
import type { Town } from "./scenes/town.ts";
import type { Place } from "./solos.ts";

// A climb of the WAGMI mountain on screen: the climber on the trail, heading up it or back down, holding the gold block overhead,
// leaning into the chains, or running the race; and the camera off the mountain's side, out over the town, with the climber against
// the slope. When they are failing it comes in close on their face, straining, until they power up; powered up, they yell and run
// and the camera swings back out to watch them finish strong. The rules move along the trail thirty times a second; the climber eases
// toward where they are, so the run is smooth.

let shown = -1;
let then = 0;

export function climbing(
  now: Extract<Scene3, { kind: "climb" }>,
  town: Town,
  place: Place,
  time: number,
): Shot {
  const dt = Math.max(0, Math.min(0.1, time - then));
  then = time;
  shown =
    shown < 0 || Math.abs(now.at - shown) > 200
      ? now.at
      : shown + (now.at - shown) * Math.min(1, dt * 14);
  town.update(time);
  town.mountain.climb(now.stage, shown, now.made);
  const here = trailPoint(shown);
  const ahead = trailPoint(
    shown < summit ? Math.min(summit, shown + 10) : Math.min(trail, shown + 10),
  );
  const yaw = Math.atan2(ahead.x - here.x, ahead.z - here.z);
  const strain = now.failing === true;
  const surge = now.surging === true;
  const face2 = surge ? "yell" : strain ? "strain" : undefined;
  const act = surge
    ? { gait: 2, lift: here.y, pose: "stand" }
    : now.stage === 0
      ? { gait: 1, lift: here.y, mix: 0.85, next: "cheer", pose: "stand" }
      : now.stage === 1
        ? { gait: 1, lift: here.y, pose: "grapple" }
        : { gait: 2, lift: here.y, pose: "stand" };
  place(
    face2 === undefined ? act : { ...act, face: face2 },
    here.x,
    here.z,
    0,
    yaw,
  );
  // Out from the hill's face over the town, looking a little uphill past the climber; in close on their face when they are failing.
  const out = new Vector3(face.x, 0, face.z);
  if (strain)
    return {
      fov: 34,
      from: here
        .clone()
        .addScaledVector(out, 3.2)
        .add(new Vector3(Math.sin(yaw) * 1.4, 2, Math.cos(yaw) * 1.4)),
      kind: "fly",
      look: here.clone().add(new Vector3(0, 1.5, 0)),
      rate: 3,
    };
  return {
    from: here
      .clone()
      .addScaledVector(out, 15)
      .add(new Vector3(0, 5.5, 0)),
    kind: "fly",
    look: here
      .clone()
      .addScaledVector(out, -3)
      .add(new Vector3(0, 1.6, 0)),
    rate: surge ? 2.5 : 1_000,
  };
}
