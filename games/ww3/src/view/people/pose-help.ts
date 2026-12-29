import type { Pose } from "./rig.ts";

// Helpers for poses. A pose names joints and how far each turns, in the body's own words (`rig.ts` lists them all with their limits).

// The same for the left and the right: both({ elbow: 1.2 }).
export const both = (values: Readonly<Record<string, number>>): Pose => {
  const pose: Record<string, number> = {};
  for (const [name, value] of Object.entries(values)) {
    pose[`${name}L`] = value;
    pose[`${name}R`] = value;
  }
  return pose;
};

// Fingers so far curled.
export const hand = (
  curl: number,
  thumb = curl * 0.7,
): Record<string, number> => ({
  index: curl,
  middle: curl,
  pinky: curl,
  ring: curl,
  thumb,
});

// A smooth step from 0 to 1 between two edges.
export const smooth = (from: number, to: number, value: number): number => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
