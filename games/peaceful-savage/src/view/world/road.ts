import { CatmullRomCurve3, Vector3 } from "three";

// Where the winding road runs: from the foot of the porch's steps away over the hill.
export const road = new CatmullRomCurve3(
  (
    [
      [0, -7.2],
      [0.9, -9.4],
      [-1.8, -12.4],
      [2.8, -16.5],
      [-1, -24],
      [4, -33],
    ] as const
  ).map(([x, z]) => new Vector3(x, 0, z)),
);
export const roadWide = 1.05;
const points = road.getSpacedPoints(80);

// Whether a spot is on the road, or within `more` of its edge.
export const onRoad = (x: number, z: number, more = 0): boolean =>
  z < -6 && points.some((p) => Math.hypot(p.x - x, p.z - z) < roadWide + more);
