import { Vector3 } from "three";

import type { PlayState } from "../rules/types.ts";
import { alongRoute, goalOf, routeOf } from "./compass.ts";
import { focusOf, intentOf } from "./attention.ts";
import { groundAt } from "./world/ground.ts";

// The way to where the story goes next, and where Sparky flies: at the lead's shoulder, or out ahead along that way and back when the story
// has stood still; and never between the camera and the lead's face.
export interface GuidedFrame {
  readonly camera: Vector3 | null;
  readonly lead: {
    readonly at: Vector3;
    readonly height: number;
    readonly yaw: number;
  } | null;
  readonly state: PlayState;
  readonly time: number;
  readonly tugging: boolean;
  readonly vision: boolean;
}

export interface Guiding {
  update(frame: GuidedFrame): {
    readonly route: readonly Vector3[] | null;
    // Null while nobody leads.
    readonly sparky: Vector3 | null;
  };
}

// Moves a light out of the line from the camera to a face, the short way.
export function outOfTheWay(
  spot: Vector3,
  camera: Vector3,
  face: Vector3,
  clearOf = 0.46,
): Vector3 {
  const way = face.clone().sub(camera);
  const far = way.length();
  if (far < 1e-3) return spot;
  way.divideScalar(far);
  const off = spot.clone().sub(camera);
  const along = off.dot(way);
  if (along < 0 || along > far + 0.2) return spot;
  const across = off.addScaledVector(way, -along);
  const gap = across.length();
  if (gap >= clearOf) return spot;
  if (gap < 0.02) across.set(0, 1, 0);
  // (Never down into them: at the least a little under the face.)
  const moved = spot.clone().addScaledVector(across.normalize(), clearOf - gap);
  return moved.setY(Math.max(moved.y, face.y - 0.1));
}

export function createGuiding(): Guiding {
  let route: Vector3[] | null = null;
  let routed = -1;
  return {
    update({ camera, lead, state, time, tugging, vision }) {
      // Worked out again a few times a second.
      const goal = vision || tugging ? goalOf(state) : null;
      if (goal === null) route = null;
      else if (route === null || state.tick - routed >= 8) {
        route = routeOf(state, goal).map((point) =>
          point.setY(groundAt(point.x, point.z) + 0.05),
        );
        routed = state.tick;
      }
      if (lead === null) return { route, sparky: null };
      // A little ahead of the lead's right shoulder, beside the camera's view of them rather than in it.
      const shoulder = lead.at
        .clone()
        .add(
          new Vector3(
            -Math.cos(lead.yaw) * 0.32 + Math.sin(lead.yaw) * 0.18,
            lead.height * 0.9,
            Math.sin(lead.yaw) * 0.32 + Math.cos(lead.yaw) * 0.18,
          ),
        );
      // Tugging, he flies on ahead along the way, again and again.
      const ahead =
        tugging && route !== null
          ? alongRoute(
              route,
              1.9 + 0.7 * Math.max(0, Math.sin(time * 2.4)) ** 3,
            ).add(
              new Vector3(
                -Math.cos(lead.yaw) * 0.45,
                lead.height * 1.05,
                Math.sin(lead.yaw) * 0.45,
              ),
            )
          : null;
      const spot = ahead ?? shoulder;
      // Never over the lead's face, nor over something being made.
      const made = intentOf(state) === "making" ? focusOf(state) : null;
      const clear = (at: Vector3, from: Vector3): Vector3 => {
        const past = made === null ? at : outOfTheWay(at, from, made, 1.1);
        const face = lead.at.clone().setY(lead.at.y + lead.height * 0.9);
        return outOfTheWay(past, from, face);
      };
      return {
        route,
        sparky: camera === null ? spot : clear(spot, camera),
      };
    },
  };
}
