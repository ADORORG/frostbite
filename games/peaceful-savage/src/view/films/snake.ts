import { risingLasts } from "../world/snake/rising.ts";
import type { Direction } from "./films.ts";
import { shoot, type Shot } from "./shots.ts";

// The great snake comes up out of the hill, whole for the first time: the ground heaves at the family's feet, its neck breaks out and
// goes over, length after length of it slides by with the people asleep in it, and at last its face comes down, close, to look at them.
const shots: readonly Shot[] = [
  {
    eye: [
      [2.3, 1.0, -12.3],
      [1.9, 0.9, -12.6],
    ],
    fov: [54, 48],
    look: [
      [0.2, 0.7, -17],
      [0.5, 1.3, -17.4],
    ],
    until: 1.7,
  },
  {
    eye: [
      [7.2, 2.6, -8.2],
      [5.8, 2.0, -9.4],
    ],
    fov: [56, 54],
    look: [
      [0.5, 2.6, -17],
      [1.2, 3.4, -16.6],
    ],
    until: 5.2,
  },
  {
    eye: [
      [-4.9, 2.2, -12.3],
      [-4.0, 1.9, -12.9],
    ],
    fov: [44, 38],
    look: [
      [-1.6, 1.6, -16.2],
      [-1.2, 1.5, -15.8],
    ],
    until: 8.4,
  },
];
const last = 13.4;

export const snake: Direction = {
  lasts: last,
  shoot({ film, snake: face }) {
    const from = shots[shots.length - 1]?.until ?? 0;
    if (film.since < from) return shoot(shots, film.since, true);
    // From between the family, up at it, as it comes down to them.
    const seen = shoot(
      [
        {
          eye: [
            [1.5, 1.5, -8.7],
            [0.7, 2.3, -10],
          ],
          fov: [50, 32],
          look: [
            [0, 5, -15],
            [0, 5, -15],
          ],
          until: last - from,
        },
      ],
      film.since - from,
      true,
    );
    return { ...seen, look: face.clone() };
  },
  world: ({ film }) => ({ rising: Math.min(risingLasts, film.since) }),
};
