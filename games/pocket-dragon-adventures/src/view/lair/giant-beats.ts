import { Vector3 } from "three";

import { rocket } from "../../rules/places.ts";
import { metres } from "./build.ts";

// When each part of the ending comes, in seconds since the rocket cracked: the eggs burst open, hatch, their lights gather, the giant is made,
// it roars, and all is calm.
export const giantBeats = {
  burst: 0.5,
  gather: 6.4,
  hatch: 4.1,
  made: 8.6,
  roar: 10.2,
  settle: 13.5,
} as const;
// Where it stands, before the rocket.
export const giantAt = new Vector3(
  metres(rocket.x) - 0.6,
  0,
  metres(rocket.z) + 8.4,
);
