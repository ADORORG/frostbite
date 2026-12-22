import { Vector3 } from "three";

import { elderAt, elderFaces } from "../../encore.ts";
import { defuAt } from "../../rules/places.ts";
import { metres } from "./build.ts";

// When each part of the ending comes, in seconds since the rocket cracked: the eggs burst open, hatch, their lights gather, the ancient one is
// made, it roars at Defu; she sees what she has done, and is afraid; she calls; two dragons come down for her, take her by the arms and lift
// her out over the wall, everything she had on her falling as she kicks; it lands; and the ancient one turns, and bows to the little dragon.
export const giantBeats = {
  burst: 0.5,
  gather: 6,
  hatch: 4.1,
  made: 8.1,
  roar: 9.5,
  scared: 12.7,
  calls: 15,
  swoop: 16.8,
  taken: 18.3,
  drops: 19,
  floor: 21.2,
  gone: 23,
  turns: 23.4,
  bows: 24,
} as const;
// Where it sits: on the open side of the rocket; facing Defu on her balcony, and then the way the little dragon came.
export const giantAt = new Vector3(metres(elderAt.x), 0, metres(elderAt.z));
export const facesDefu = Math.atan2(
  metres(defuAt.x) - giantAt.x,
  metres(defuAt.z) - giantAt.z,
);
export const facesHero = elderFaces;
// Her place on the balcony by the rocket.
export const balconyAt = new Vector3(
  metres(defuAt.x) - 0.1,
  1.46,
  metres(defuAt.z) - 0.4,
);
