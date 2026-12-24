import { Vector3 } from "three";

import type { HeroId } from "../../rules/constants.ts";
import { smooth } from "../body/profile.ts";
import { being, moving } from "../acting.ts";
import { danceOf } from "../body/moves.ts";
import { feeling } from "../body/quiet.ts";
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

export const together: Direction = {
  cast(hero, scene) {
    const at = place(hero, scene);
    if (at === null) return null;
    const { since, suit } = scene.film;
    const line = lineOf[hero];
    if (suit === "light")
      return {
        acting: moving(danceOf[hero]),
        at,
        yaw: Math.PI,
      };
    if (suit === "see") {
      // Two and two, they turn to each other.
      const toward = line % 2 === 0 ? 1 : -1;
      const turned = smooth(0.6, 1.8, since);
      return {
        acting: being(since > 2 ? "smile" : "calm"),
        at,
        yaw: Math.PI + toward * turned * 1.15,
      };
    }
    return {
      acting: {
        arms: true,
        expression: "calm",
        shut: since > 1.4,
        ...feeling(since),
      },
      at,
      yaw: Math.PI,
    };
  },
  lasts: 7.8,
  shoot: ({ film }) => shoot(shots, film.since, true),
};
