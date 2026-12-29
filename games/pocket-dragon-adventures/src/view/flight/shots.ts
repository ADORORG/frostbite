import { Vector3 } from "three";

import { ease } from "../beast/stance.ts";
import {
  bends,
  createFlown,
  flightAt,
  flightBeats as b,
  type Flown,
  flown,
} from "./path.ts";

// Where the camera is on the last flight, once they are out of the hall: down among the thorns as they come up out of the tower against the
// moon; beside them, close; over the great shoulder as it goes down; on the ground as it comes, and over; far to one side, with all of the
// fire behind it; and at last still, as they get smaller. Returns the lens.
export const flightEye = new Vector3();
export const flightLook = new Vector3();
const now = createFlown();
const side = new Vector3();
const ahead = new Vector3();
const put = (
  flying: Flown,
  into: Vector3,
  across: number,
  up: number,
  on: number,
): Vector3 => {
  ahead.set(Math.sin(flying.face), 0, Math.cos(flying.face));
  side.set(ahead.z, 0, -ahead.x);
  return into
    .copy(flying.at)
    .addScaledVector(side, across)
    .addScaledVector(ahead, on)
    .setY(flying.at.y + up);
};
const from = (x: number, y: number, d: number): Vector3 =>
  flightEye.set(x, y, -d).add(flightAt);

export function flightShot(s: number): number {
  flown(s, now);
  if (s < b.beside) {
    const t = ease((s - b.out) / (b.beside - b.out));
    from(39 - 4 * t, 4.2 + 2 * t, 88 - 4 * t);
    flightLook.set(2, 33 + 12 * t, 0).add(flightAt);
    flightLook.lerp(now.at, 0.35 * t);
    return 50 - 4 * t;
  }
  if (s < b.dives) {
    // Close by its cheek, the little one up between the horns, the wings behind them.
    const t = (s - b.beside) / (b.dives - b.beside);
    put(now, flightEye, 5.4 - 1.6 * t, 3.4 + 0.9 * t, 10.6 - 1.2 * t);
    put(now, flightLook, 0, 3.1, 4.6 - 0.8 * t);
    return 44;
  }
  if (s < b.over) {
    const t = ease((s - b.dives) / (b.over - b.dives));
    put(now, flightEye, 1.6 - 1.2 * t, 8.6 - 0.6 * t, -9.5 + 1.5 * t);
    put(now, flightLook, 0, 1.6 - 5.5 * t, 16 + 4 * t);
    return 62;
  }
  if (s < b.along) {
    // It comes down the valley at whoever is standing there, and goes over.
    const d = 186;
    from(bends(d) + 11.5, 3.1, d);
    flightLook.copy(now.at).y -= 3.4 - 1.6 * ease((s - b.over) / 3);
    return 60;
  }
  if (s < b.away) {
    const t = ease((s - b.along) / (b.away - b.along));
    put(now, flightEye, -37 + 5 * t, 9 + 7 * t, 11 - 25 * t);
    put(now, flightLook, 1.5, -5.4, -5);
    return 50;
  }
  // The morning.
  const t = ease((s - b.away) / 7);
  const d = 146 + 1.4 * Math.min(14, s - b.away);
  from(bends(d) - 7 + 4 * t, 13 + 7 * t, d);
  flightLook.set(6, 20 + 13 * t, -480).add(flightAt);
  flightLook.lerp(now.at, 0.5 * (1 - t));
  return 52 - 6 * t;
}

export const morningAt = (s: number): number =>
  0.16 * ease((s - b.dives) / 6) + 0.84 * ease((s - b.along - 1) / 11);
