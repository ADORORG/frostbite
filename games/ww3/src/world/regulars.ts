import { aroundCourt, court, frontAngle, frontOf } from "./town-map.ts";

// The ones who are always at it: three dancers behind the Dance Studio's glass, and three riders carving round the Hover Park's bowl. Where
// each is goes by the clock alone.

export interface Regular {
  readonly dance: string;
  readonly id: number;
  readonly lean: number;
  readonly x: number;
  readonly y: number;
  readonly yaw: number;
  readonly z: number;
}

const studio = frontAngle(frontOf("gym", 3));
const steps = ["danceGlad", "groove", "whirl"] as const;
const dancers = [-1, 0, 1].map((side, at): Regular => {
  const [x, z] = aroundCourt(1, studio, court.face + 2.6);
  return {
    dance: steps[at] ?? "groove",
    id: 500 + at,
    lean: 0,
    x: x - Math.sin(studio) * side * 1.9,
    y: 0.06,
    yaw: Math.atan2(-Math.cos(studio), -Math.sin(studio)),
    z: z + Math.cos(studio) * side * 1.9,
  };
});

export const bowlAt = aroundCourt(
  2,
  frontAngle(frontOf("park", 2)),
  court.face + 11,
);
// The bowl's floor so far from its middle.
export const bowlHeight = (radius: number): number =>
  0.05 + (Math.min(6, radius) / 6) ** 2 * 1.9;

export function rider(at: number, time: number): Regular {
  const turn = time * (0.9 + at * 0.25) + at * 2.1;
  const radius = 3.4 + Math.sin(time * 1.3 + at) * 1.9;
  // Up the wall and back down: the way they go is along the ring and out or in with it.
  const outward = Math.cos(time * 1.3 + at) * 1.9 * 1.3;
  const round = radius * (0.9 + at * 0.25);
  const vx = Math.cos(turn) * outward - Math.sin(turn) * round;
  const vz = Math.sin(turn) * outward + Math.cos(turn) * round;
  return {
    dance: "ride",
    id: 520 + at,
    lean: -(radius / 6) * 0.55,
    x: bowlAt[0] + Math.cos(turn) * radius,
    y: bowlHeight(radius) + 0.16,
    yaw: Math.atan2(vx, vz),
    z: bowlAt[1] + Math.sin(turn) * radius,
  };
}

// Everybody always at it now; the riders clear the bowl for a game of H.O.V.E.R.
export const regulars = (
  time: number,
  bowlFree: boolean,
): readonly Regular[] => [
  ...dancers,
  ...(bowlFree ? [0, 1, 2].map((at) => rider(at, time)) : []),
];
