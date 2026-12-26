import { Color, Vector3 } from "three";

import type { PlayState } from "../rules/types.ts";

// Which of the places away from the Depths the dragon is in, if any, and the light and air of the two that lie under a night sky.
export type Place = "road" | "lair" | "garden" | null;
export const placeOf = (state: PlayState): Place =>
  state.phase === "chase"
    ? "road"
    : state.phase === "lair"
      ? "lair"
      : state.aloft
        ? "garden"
        : null;

export const nights = {
  garden: {
    air: new Color("#221c4a"),
    bright: 1.6,
    key: {
      colour: new Color("#c4ccff"),
      from: new Vector3(4, 8, -6),
      power: 1.8,
    },
    sky: new Color("#8a86e0"),
    thick: 0.012,
  },
  lair: {
    air: new Color("#160a28"),
    bright: 1.5,
    key: {
      colour: new Color("#b8a8ff"),
      from: new Vector3(-4, 8, 5),
      power: 1.6,
    },
    sky: new Color("#8a5ad0"),
    thick: 0.02,
  },
} as const;
