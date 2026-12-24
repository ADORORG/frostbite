import { Vector3 } from "three";

import { smooth } from "../body/profile.ts";
import { both, hand } from "../body/keys.ts";
import { idle } from "../body/poses.ts";
import { lineOf } from "../family-farewell.ts";
import { atTree } from "../farewell.ts";
import { risingLasts } from "../world/snake/rising.ts";
import type { Direction } from "./films.ts";
import { shoot, type Shot } from "./shots.ts";

// Healed, the great snake lets its people go: from its tail to its head they wake and rise off it as light, over the family on the hill. And
// then they are home: round the tree in the hall they step out of the light one by one, a palm raised, looking at their own.
export const lettingUntil = 5;
const onHill = (line: number): Vector3 =>
  new Vector3(
    (1.5 - line) * 0.95,
    0,
    -11.2 - (line === 1 || line === 2 ? 0.5 : 0),
  );

const hill: readonly Shot[] = [
  {
    eye: [
      [3.6, 1.1, -8.4],
      [2.7, 0.8, -8.9],
    ],
    fov: [58, 60],
    look: [
      [0, 3.4, -16],
      [0, 5.6, -16],
    ],
    until: 3.1,
  },
  {
    eye: [
      [-0.9, 0.9, -14.9],
      [-0.4, 0.8, -14.6],
    ],
    fov: [44, 40],
    look: [
      [0, 1.25, -11.3],
      [0, 1.35, -11.3],
    ],
    until: lettingUntil,
  },
];
const hall: readonly Shot[] = [
  {
    eye: [
      [0.2, 1.95, 2.3],
      [0.1, 2.15, 2.7],
    ],
    fov: [38, 34],
    look: [
      [1.45, 1.4, 7],
      [1.5, 1.7, 7],
    ],
    until: 2.6,
  },
  {
    eye: [
      [-0.1, 2.0, 2.4],
      [-0.1, 2.3, 2.8],
    ],
    fov: [38, 34],
    look: [
      [-1.45, 1.6, 7],
      [-1.5, 2.1, 7],
    ],
    until: 4.4,
  },
  {
    eye: [
      [0.2, 1.25, 1.9],
      [0, 1.75, 0.9],
    ],
    fov: [52, 58],
    look: [
      [0, 1.7, 6],
      [0, 2.2, 6],
    ],
    until: 7.4,
  },
];

const wonder = both({
  ...hand(0.25),
  "arm.front": 0.35,
  "arm.side": 0.3,
  elbow: 0.75,
});

export const ancestors: Direction = {
  cast(hero, { film, time }) {
    const line = lineOf[hero];
    const { since } = film;
    if (since < lettingUntil)
      return {
        acting: {
          arms: true,
          expression: since > 1.2 ? "smile" : "open",
          pose: {
            ...wonder,
            "head.nod": -0.36 * smooth(0.2, 1.4, since),
          },
        },
        at: onHill(line),
        jacket: true,
        shine: 0.55,
        yaw: Math.PI,
      };
    return {
      acting: {
        arms: since > lettingUntil + 4.6,
        expression: "smile",
        pose:
          since > lettingUntil + 4.6
            ? { ...wonder, "head.nod": -0.2 }
            : idle(hero, time, true),
      },
      at: atTree(line),
      jacket: true,
      shine: 0.35,
      yaw: 0,
    };
  },
  lasts: lettingUntil + 7,
  shoot: ({ film: { since } }) =>
    since < lettingUntil
      ? shoot(hill, since, true)
      : shoot(hall, since - lettingUntil),
  world: ({ film: { since } }) =>
    since < lettingUntil
      ? {
          letting: Math.max(0.01, since * 0.8),
          rings: 3,
          rising: risingLasts,
          sparkyAt: new Vector3(Math.sin(since * 2) * 1.2, 4.6, -11.6),
        }
      : {
          // They come one after another, a little slower than in the farewell itself.
          home: 2.6 + (since - lettingUntil) * 0.55,
          rings: 3,
          sparkyAt: new Vector3(Math.sin(since * 1.6) * 0.7, 2.2, 4.4),
        },
};
