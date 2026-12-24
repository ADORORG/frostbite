import { Vector3 } from "three";

import { smooth } from "../body/profile.ts";
import { handKey } from "../body/keys.ts";
import { both, hand } from "../body/keys.ts";
import { idle } from "../body/poses.ts";
import type { Direction } from "./films.ts";
import { shoot, type Shot } from "./shots.ts";

// What Kai's hologram can do. He holds it small between his hands, throws it out over the meadow, and it opens there as tall as the trees: a
// city of light on every floor, and out from behind it, slow and enormous, a whale made of the same light, swimming.
export const thrownAt = 1.9;
export const cityAt = new Vector3(0, 0, -14.5);
const stands = new Vector3(0.1, 0, -5.15);

const shots: readonly Shot[] = [
  {
    eye: [
      [0.75, 1.25, -6.75],
      [0.55, 1.22, -6.45],
    ],
    fov: [34, 28],
    look: [
      [0.1, 1.06, -5.3],
      [0.1, 1.06, -5.4],
    ],
    until: 1.9,
  },
  {
    eye: [
      [1.7, 2.75, -2.3],
      [1.4, 2.6, -2.7],
    ],
    fov: [58, 64],
    look: [
      [0, 1.8, -14],
      [0, 6.4, -14],
    ],
    until: 5,
  },
  {
    eye: [
      [7.4, 0.8, -6.6],
      [5.9, 1.0, -6.2],
    ],
    fov: [64, 62],
    look: [
      [-1.6, 5.4, -14],
      [-2.4, 5.8, -12.6],
    ],
    until: 8.2,
  },
  {
    eye: [
      [1.5, 1.35, -7.3],
      [1.1, 1.3, -6.9],
    ],
    fov: [32, 30],
    look: [
      [0.05, 1.22, -5.1],
      [0.05, 1.22, -5.1],
    ],
    until: 10.2,
  },
];

const throwing = both({
  ...hand(0.1),
  "arm.front": 1.75,
  "arm.side": 0.34,
  elbow: 0.12,
  "chest.bend": -0.05,
});

export const hologram: Direction = {
  cast(hero, { film, lead, party, time }) {
    const { since } = film;
    const watching = hero !== "kai";
    if (watching && hero !== lead?.hero && !party.includes(hero)) return null;
    const order = ["zora", "heerah", "ali"].indexOf(hero);
    const thrown = smooth(thrownAt - 0.35, thrownAt + 0.1, since);
    const looks = -0.32 * smooth(2.4, 3.6, since) * (since < 8.2 ? 1 : 0.2);
    return {
      acting: watching
        ? {
            arms: false,
            expression: since > thrownAt ? "open" : "smile",
            pose: { ...idle(hero, time, true), "head.nod": looks },
          }
        : {
            arms: since < 8.2,
            expression: since > 8.2 ? "smile" : "smirk",
            pose:
              since > 8.2
                ? idle(hero, time, true)
                : thrown > 0.5
                  ? { ...throwing, "head.nod": looks }
                  : handKey("cup", 1),
          },
      at: watching
        ? new Vector3([-1.05, 1.15, 2.05][order] ?? 1.5, 0, -4.85)
        : stands.clone(),
      yaw: Math.PI,
    };
  },
  lasts: 10,
  shoot: ({ film }) => shoot(shots, film.since),
};
