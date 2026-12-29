import { Vector3 } from "three";

import { smooth } from "../body/profile.ts";
import { portraitHug } from "../body/poses.ts";
import { embrace, lineOf } from "../family-farewell.ts";
import { farewell, hugAt } from "../farewell.ts";
import type { Direction } from "./films.ts";
import { shoot, type Shot } from "./shots.ts";

// The last of them is found, and the four are together: they come running from both sides of the hall and hold on, the great tree behind them,
// and Sparky in the middle.
const from = [
  new Vector3(2.3, 0, 2.6),
  new Vector3(2.1, 0, 3.6),
  new Vector3(-2.1, 0, 3.3),
  new Vector3(-2.3, 0, 2.4),
];
const starts = [0.35, 0.15, 0.1, 0.4];
const closed = 2.7;

const shots: readonly Shot[] = [
  {
    eye: [
      [0.7, 0.55, 0.75],
      [0.35, 0.8, 1.1],
    ],
    fov: [58, 50],
    look: [
      [0.05, 1.0, 4],
      [0.05, 1.05, 4],
    ],
    until: 2.5,
  },
  {
    eye: [
      [1.75, 1.5, 1.7],
      [1.25, 1.5, 1.8],
    ],
    fov: [38, 34],
    look: [
      [0.25, 1.36, 4.1],
      [0.12, 1.32, 4.1],
    ],
    until: 4.4,
  },
  {
    eye: [
      [-0.15, 1.2, 1.75],
      [-0.05, 1.7, 0.75],
    ],
    fov: [40, 46],
    look: [
      [0.08, 1.15, 4.1],
      [0.05, 1.5, 4.4],
    ],
    until: 7,
  },
];

export const family: Direction = {
  after({ characters, film }) {
    embrace(farewell.hug[0] + film.since - closed + 0.9, characters);
  },
  cast(hero, { film }) {
    const line = lineOf[hero];
    const { since } = film;
    const start = starts[line] ?? 0;
    const come = smooth(start, start + 2, since);
    const home = hugAt(line);
    const at = (from[line] ?? home).clone().lerp(home, come);
    const hugging = come > 0.9;
    return {
      acting: {
        arms: hugging,
        expression: come > 0.5 ? "smile" : "open",
        pose: hugging ? portraitHug(line) : null,
      },
      at,
      yaw: hugging
        ? Math.PI
        : Math.atan2(home.x - at.x, home.z - at.z) + (1 - come) * 0.01,
    };
  },
  lasts: 6.8,
  shoot: ({ film }) => shoot(shots, film.since),
  world({ characters, film }) {
    const held = characters.zora
      .hand("L")
      .lerp(characters.zora.hand("R"), 0.5)
      .add(new Vector3(0, 0.07, -0.1));
    const over = new Vector3(
      Math.sin(film.since * 2.6) * 0.8,
      1.9,
      3.3 + Math.cos(film.since * 2.6) * 0.4,
    );
    return {
      rings: 3,
      sparkyAt: over.lerp(held, smooth(2.2, 3.1, film.since)),
    };
  },
};
