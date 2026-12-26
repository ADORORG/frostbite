import type { PlayState } from "../../rules/types.ts";

// How the dragon tells what is near it, for what it says.
export interface Edges {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}
export const point = (at: {
  readonly x: number;
  readonly z: number;
}): Edges => ({
  x0: at.x,
  x1: at.x,
  z0: at.z,
  z1: at.z,
});
// How near a thing is before the dragon speaks of it (millimetres).
export const nearby = 3_300;
export const close = (state: PlayState, box: Edges, reach = nearby): boolean =>
  Math.hypot(
    Math.max(box.x0 - state.x, 0, state.x - box.x1),
    Math.max(box.z0 - state.z, 0, state.z - box.z1),
  ) < reach;
