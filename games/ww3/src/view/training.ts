import { Vector3 } from "three";

import type { Act } from "./body/animate.ts";
import type { Shot } from "./camera.ts";
import type { Scene3 } from "./scene3.ts";
import { gymSpots, type Gym } from "./scenes/gym.ts";
import type { Place } from "./solos.ts";

// Training in the gym on screen. Hash Lift (the Proof-of-Work Gym) is a barbell pressed overhead on the platform, up on every rep;
// Proof Parry (the Zero-Knowledge Dojo) is a fighting stance on the mats against a coach's pads, a strike on every parry; Combo Compile
// (the Smart Contract Lab) is the heavy bag, punched and kicked in turn, swinging with each hit. Between drills (the cards of booking,
// betting and results) the player stands on the mats and the camera takes in the room.

const hold = (time: number, since: number, act: Act): Act =>
  since >= 0 && since < 0.5 ? act : { pose: "stance", snap: 0.3 };

export function training(
  now: Extract<Scene3, { kind: "gym" }>,
  gym: Gym,
  place: Place,
  time: number,
): Shot {
  const since = time - now.hit;
  gym.update(time, now.drilling && now.which === 2 ? since : -1);
  if (!now.drilling) {
    gym.set(now.which, null);
    const [x, z, yaw] = gymSpots.idle;
    place({ pose: "stand" }, x, z, 0, yaw);
    return { at: new Vector3(0, 1.6, -1), back: 11, kind: "wide", up: 2.6 };
  }
  if (now.which === 0) {
    const [x, z, yaw] = gymSpots.lift;
    const up = since >= 0 && since < 0.7;
    gym.set(0, [x, up ? 2.35 : 1.5, z + 0.05]);
    place({ pose: up ? "liftHigh" : "lift", snap: 0.4 }, x, z, 0, yaw);
    return {
      from: new Vector3(x + 3.2, 2.4, z + 5),
      kind: "fly",
      look: new Vector3(x, 1.4, z),
    };
  }
  gym.set(now.which, null);
  if (now.which === 1) {
    const [x, z, yaw] = gymSpots.pads;
    place(hold(time, since, { pose: "punchHit" }), x, z, 0, yaw);
    return {
      from: new Vector3(x - 2.8, 2.2, z + 4.6),
      kind: "fly",
      look: new Vector3(x + 0.6, 1.2, z + 0.4),
    };
  }
  const [x, z, yaw] = gymSpots.bag;
  place(
    hold(time, since, { pose: now.reps % 2 === 0 ? "punchHit" : "kickHit" }),
    x,
    z,
    0,
    yaw,
  );
  return {
    from: new Vector3(x + 2.6, 2.3, z + 3.6),
    kind: "fly",
    look: new Vector3(x, 1.2, z - 0.8),
  };
}
