import { Vector3 } from "three";

import type { HeroId } from "../../rules/constants.ts";
import { smooth } from "../body/profile.ts";
import { both, hand } from "../body/keys.ts";
import { dance } from "../body/poses.ts";
import { lineOf } from "../family-farewell.ts";
import type { Direction, Scene } from "./films.ts";
import { shoot, type Shot } from "./shots.ts";

// The family answers a card from their deck with their bodies, out on the lawn: a light one is a dance, a seeing one is a slow look at
// whoever is beside you, and a deep one is a hand laid where it sits, and two slow breaths.
const shots: readonly Shot[] = [
  {
    eye: [
      [1.8, 1.0, -11.4],
      [0.4, 1.15, -11.7],
    ],
    fov: [48, 46],
    look: [
      [0, 0.95, -7.6],
      [0, 1.0, -7.6],
    ],
    until: 4,
  },
  {
    eye: [
      [-1.5, 1.25, -10.2],
      [-0.7, 1.25, -10],
    ],
    fov: [40, 38],
    look: [
      [0.2, 1.1, -7.6],
      [0.1, 1.1, -7.6],
    ],
    until: 8,
  },
];

const place = (hero: HeroId, { lead, party }: Scene): Vector3 | null => {
  const here = [...new Set([lead?.hero, ...party])]
    .filter((one): one is HeroId => one !== undefined)
    .sort((a, b) => lineOf[a] - lineOf[b]);
  const at = here.indexOf(hero);
  if (at < 0) return null;
  return new Vector3(((here.length - 1) / 2 - at) * 1.02, 0, -7.6);
};

const laid = (breath: number) => ({
  ...both(hand(0.3)),
  "arm.frontL": 0.15,
  "arm.frontR": 0.62,
  "arm.sideL": 0.12,
  "arm.sideR": 0.12,
  "arm.twistR": -0.95,
  elbowL: 0.25,
  elbowR: 1.95,
  "chest.bend": -0.1 * breath,
  "head.nod": 0.2 - 0.18 * breath,
});

export const together: Direction = {
  cast(hero, scene) {
    const at = place(hero, scene);
    if (at === null) return null;
    const { since, suit } = scene.film;
    const line = lineOf[hero];
    if (suit === "light")
      return {
        acting: {
          arms: true,
          expression: "smile",
          pose: dance(since * 1.05 + line * 0.18, hero === "zora"),
        },
        at,
        yaw: Math.PI + Math.sin(since * 1.4 + line) * 0.35,
      };
    if (suit === "see") {
      // Two and two, they turn to each other.
      const toward = line % 2 === 0 ? 1 : -1;
      const turned = smooth(0.6, 1.8, since);
      return {
        acting: {
          arms: true,
          expression: since > 2 ? "smile" : "calm",
          pose: {
            ...both({ ...hand(0.25), "arm.front": 0.3, elbow: 0.55 }),
            "head.nod": 0.04,
          },
        },
        at,
        yaw: Math.PI + toward * turned * 1.15,
      };
    }
    const breath = 0.5 - 0.5 * Math.cos((since * Math.PI * 2) / 3.9);
    return {
      acting: { arms: true, expression: "calm", pose: laid(breath) },
      at,
      yaw: Math.PI,
    };
  },
  lasts: 7.8,
  shoot: ({ film }) => shoot(shots, film.since, true),
};
