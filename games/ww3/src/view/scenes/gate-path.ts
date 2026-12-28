import { CatmullRomCurve3, Vector3 } from "three";

import { tunnel } from "./cave-shape.ts";
import { gateAt } from "./gate-doors.ts";

// The magical spark's ways at the Fate Gate. Its flight, which the camera follows: in at the tunnel's far end, weaving from side to side
// and up and down between the torches all the way along, out into the cave, round the huge gate (left, up across the face of its arch,
// and down the right), and in to hang before the closed doors. Then its drop: out from the doors in a loose spiral and down to the spot
// over the small figure, where it opens into the hologram.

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

const flightPath = curve([
  [0, 5, tunnel.far - 2],
  [3.4, 3, 160],
  [-3.4, 6.4, 136],
  [2.6, 3.4, 112],
  [-3, 6.6, 88],
  [2, 4, 62],
  [0, 5, tunnel.mouth + 8],
  [-14, 10, 18],
  [-24, 17, -1],
  [-12, 30, 6],
  [10, 31, 6],
  [23, 17, -1],
  [12, 11, 4],
  doorAt,
]);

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

// The spark's place and heading at `u` along its flight.
export function sparkAt(u: number): {
  readonly at: Vector3;
  readonly ahead: Vector3;
} {
  const f = clamp(u);
  return { ahead: flightPath.getTangentAt(f), at: flightPath.getPointAt(f) };
}
