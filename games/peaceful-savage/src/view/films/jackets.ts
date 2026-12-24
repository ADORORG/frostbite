import { Vector3 } from "three";

import type { HeroId } from "../../rules/constants.ts";
import { smooth } from "../body/profile.ts";
import { both, hand } from "../body/keys.ts";
import { idle } from "../body/poses.ts";
import { lineOf } from "../family-farewell.ts";
import type { Direction } from "./films.ts";
import { shoot, type Shot } from "./shots.ts";

// Mama makes the jackets. At the loom she draws the maridium out of the air between her hands, and a jacket is woven in light, thread by
// thread and sign by sign; then there are four of them, turning; they wake, and each finds its own: over the shoulders, down the arms, a
// ring of light at the feet; and the family stands up straight in them, with everyone they come from behind them.
export const wovenAt = new Vector3(5.2, 0, 11.3);
export const [litAt, worn] = [4.1, 6.4];
const mama = new Vector3(5.2, 0, 12.25);
const line = (hero: HeroId): Vector3 =>
  new Vector3([1.5, 0.52, -0.5, -1.5][lineOf[hero]] ?? 0, 0, 3.7);
// When each puts theirs on: Zora first.
const order: Readonly<Record<HeroId, number>> = {
  ali: 2,
  heerah: 3,
  kai: 1,
  zora: 0,
};
export const putOn = (hero: HeroId): number => worn + 1 + order[hero] * 0.55;
export const powered = 10.2;
export const jacketsLast = 14;

const shots: readonly Shot[] = [
  {
    eye: [
      [6.5, 1.5, 10.0],
      [6.1, 1.42, 10.1],
    ],
    fov: [44, 40],
    look: [
      [5.2, 1.18, 11.9],
      [5.2, 1.16, 11.8],
    ],
    until: 2.2,
  },
  {
    eye: [
      [3.95, 1.5, 10.55],
      [4.2, 1.42, 10.5],
    ],
    fov: [38, 32],
    look: [
      [5.2, 1.24, 11.7],
      [5.2, 1.24, 11.6],
    ],
    until: 3.9,
  },
  {
    eye: [
      [5.2, 1.3, 9.0],
      [5.2, 1.55, 8.4],
    ],
    fov: [40, 52],
    look: [
      [5.2, 1.2, 11.5],
      [5.2, 1.25, 11.5],
    ],
    until: worn,
  },
  {
    eye: [
      [1.0, 1.2, 0.9],
      [-0.5, 1.15, 1.05],
    ],
    fov: [50, 48],
    look: [
      [0.2, 1.1, 3.7],
      [-0.1, 1.1, 3.7],
    ],
    until: powered,
  },
  {
    eye: [
      [0, 0.42, 1.0],
      [0, 0.62, 0.6],
    ],
    fov: [58, 54],
    look: [
      [0, 1.25, 3.7],
      [0, 1.5, 4.2],
    ],
    until: jacketsLast,
  },
];

const strong: Readonly<Record<HeroId, Readonly<Record<string, number>>>> = {
  ali: { "chest.bend": -0.1 },
  heerah: { "chest.bend": -0.1, "head.tilt": -0.05 },
  kai: { "chest.bend": -0.12, "head.tilt": 0.06 },
  zora: { "chest.bend": -0.1 },
};

export const jackets: Direction = {
  cast(hero, { film: { since }, time }) {
    if (since < worn) {
      if (hero !== "heerah") return null;
      // Her hands lead the threads: over and under, drawing apart, coming together.
      const beat = time * 2.1;
      const open = smooth(litAt - 0.3, litAt + 0.7, since);
      return {
        acting: {
          arms: true,
          expression: since > litAt ? "smile" : "calm",
          pose: {
            ...both({
              ...hand(0.35 + 0.25 * Math.sin(beat * 1.7), 0.2),
              elbow: 1.05 - open * 0.45,
            }),
            "arm.frontL":
              0.95 + Math.sin(beat) * 0.28 * (1 - open) + open * 0.35,
            "arm.frontR":
              0.95 + Math.sin(beat + 2.2) * 0.28 * (1 - open) + open * 0.35,
            "arm.sideL": 0.2 + Math.cos(beat * 0.8) * 0.16 + open * 0.55,
            "arm.sideR": 0.2 - Math.cos(beat * 0.8) * 0.16 + open * 0.55,
            "head.nod": 0.16 - open * 0.3,
            "spine.twist": Math.sin(beat * 0.5) * 0.08,
          },
        },
        at: mama.clone(),
        jacket: false,
        yaw: Math.PI,
      };
    }
    const on = putOn(hero);
    const out =
      smooth(on - 0.9, on - 0.25, since) *
      (1 - smooth(on + 0.35, on + 1, since));
    const stood = smooth(powered - 0.3, powered + 0.5, since);
    return {
      acting: {
        arms: out > 0.02 || stood > 0.02,
        expression: since > on ? "smile" : "open",
        pose:
          out > 0.02 || stood < 0.02
            ? {
                ...(out > 0.02
                  ? both({
                      ...hand(0.15),
                      "arm.side": 0.25 + out * 0.5,
                      elbow: 0.15,
                    })
                  : idle(hero, time, true)),
              }
            : {
                ...both({
                  ...hand(0.3 + stood * 0.9),
                  "arm.side": 0.2 + stood * 0.16,
                  elbow: 0.25,
                }),
                ...strong[hero],
              },
      },
      at: line(hero),
      jacket: since >= on,
      shine: Math.max(0, 1 - Math.abs(since - on - 0.1) / 1.1) * 0.8 + stood,
      yaw: Math.PI,
    };
  },
  lasts: jacketsLast,
  shoot: ({ film }) => shoot(shots, film.since),
  world: ({ film: { since } }) => ({
    ...(since > powered + 0.2 ? { home: 2.6 + (since - powered) * 0.62 } : {}),
    rings: 3,
    sparkyAt:
      since < worn
        ? new Vector3(
            5.2 + Math.sin(since * 1.7) * 0.85,
            1.75,
            11.6 + Math.cos(since * 1.7) * 0.5,
          )
        : new Vector3(Math.sin(since * 1.4) * 1.1, 2.15, 3.3),
  }),
};
