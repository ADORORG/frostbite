import { Vector3 } from "three";

import type { Over } from "../cast/runner.ts";

// Where a dragon is in the opening at a moment, and how it holds itself.
export interface Placed {
  readonly at: Vector3;
  readonly heading: number;
  readonly over: Over;
  // Its size against its full size (it shrinks into the portal), and whether it is in the picture.
  readonly scale: number;
  readonly shown: boolean;
  // How brightly the portal flares as it goes through (0 to 1), and whether it is breathing fire.
  readonly flare: number;
  readonly breathing: boolean;
}

export const hidden: Placed = {
  at: new Vector3(0, -50, 0),
  breathing: false,
  flare: 0,
  heading: 0,
  over: {},
  scale: 1,
  shown: false,
};
