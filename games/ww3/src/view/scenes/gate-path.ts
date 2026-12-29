import { CatmullRomCurve3, Vector3 } from "three";

import { openingLength, pace, sparkPlace } from "../credits-path.ts";
import { gateTimes } from "../gate-time.ts";
import { tunnel } from "./cave-shape.ts";
import { gateAt } from "./gate-size.ts";

// The magical spark's ways at the Fate Gate. Its flight, from where the opening left it near the end of the
// old way, out into the cave, round the huge gate (left, up across the face of its beam, and down the right), and in to hang before the
// closed doors. Then its drop: out from the doors in a loose spiral and down to the spot over the small figure, where it opens into the
// hologram.

const door = gateAt;
// Where the figure stops before the doors, the hologram over them, and the spark waiting at the doors.
export const stand = door + 10;
export const holoAt = [0, 7.6, stand] as const;
export const doorAt = [0, 12, door + 5] as const;

const curve = (points: readonly (readonly number[])[]): CatmullRomCurve3 =>
  new CatmullRomCurve3(
    points.map(([x = 0, y = 0, z = 0]) => new Vector3(x, y, z)),
    false,
    "centripetal",
  );

const start = sparkPlace(openingLength);
const flightPath = curve([
  // (Where the opening's flight leaves off: `credits-path.ts`.)
  start.toArray(),
  [0, 2.4, start.z - 9],
  [0, 5, tunnel.mouth + 4],
  [-14, 10, 18],
  [-24, 17, -1],
  [-12, 30, 6],
  [10, 31, 6],
  [23, 17, -1],
  [12, 11, 4],
  doorAt,
]);

// How far along the flight it is at `t` seconds: as quick to begin with as the opening was going, and slowing to a stop at the doors.
export const lands = gateTimes.raise - 0.6;
const swift = (pace * lands) / flightPath.getLength();
export function flown(t: number): number {
  const x = Math.max(0, Math.min(1, t / lands));
  return swift * (x ** 3 - 2 * x * x + x) + x * x * (3 - 2 * x);
}

const dropPath = curve([
  doorAt,
  [-3, 16, door + 5],
  [3, 12, stand - 3],
  [-1.5, 9, stand - 0.8],
  holoAt,
]);

// A way the spark goes along: its place at `u` (0 to 1, at an even speed), and how far back along it each spot of its trail sits.
export interface Way {
  at(u: number): Vector3;
  readonly step: number;
}

const clamp = (u: number): number => Math.max(0, Math.min(1, u));

export const flight: Way = {
  at: (u) => flightPath.getPointAt(clamp(u)),
  step: 0.0025,
};
export const drop: Way = {
  at: (u) => dropPath.getPointAt(clamp(u)),
  step: 0.02,
};
