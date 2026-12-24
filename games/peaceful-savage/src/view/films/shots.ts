import { Vector3 } from "three";

import { smooth } from "../body/profile.ts";
import { groundAt } from "../world/ground.ts";

// How a film is shot: one after another, each shot held until its time, the camera gliding from where the shot begins to where it ends.
export interface Seen {
  readonly eye: Vector3;
  readonly fov: number;
  readonly look: Vector3;
}

type Place = readonly [number, number, number];
export interface Shot {
  readonly eye: readonly [Place, Place];
  readonly fov: readonly [number, number];
  readonly look: readonly [Place, Place];
  // When the next shot begins, in seconds from the start of the film.
  readonly until: number;
}

const between = ([from, to]: readonly [Place, Place], t: number): Vector3 =>
  new Vector3(...from).lerp(new Vector3(...to), t);

export const shotAt = (shots: readonly Shot[], since: number): number =>
  Math.max(
    0,
    shots.findIndex(({ until }) => since < until) === -1
      ? shots.length - 1
      : shots.findIndex(({ until }) => since < until),
  );

// Heights are over the ground where `grounded`, for shots out on the meadow, which rises and falls.
export function shoot(
  shots: readonly Shot[],
  since: number,
  grounded = false,
): Seen {
  const at = shotAt(shots, since);
  const shot = shots[at];
  if (shot === undefined)
    return { eye: new Vector3(0, 2, -9), fov: 50, look: new Vector3(0, 1, 0) };
  const from = shots[at - 1]?.until ?? 0;
  const t = smooth(from - 0.4, shot.until + 0.4, since);
  const eye = between(shot.eye, t);
  const look = between(shot.look, t);
  if (grounded) {
    eye.y += groundAt(eye.x, eye.z);
    look.y += groundAt(look.x, look.z);
  }
  return {
    eye,
    fov: shot.fov[0] + (shot.fov[1] - shot.fov[0]) * t,
    look,
  };
}
