import type { Point } from "../../rules/geometry.ts";
import type { PlayState } from "../../rules/types.ts";
import { solids, standable } from "../../rules/world.ts";

// The way from where the dragon is to somewhere in the Depths, round whatever stands between: a flood out from the goal over a grid of the
// floor, once, and then downhill along it from the dragon.
const cell = 500;
const edge = { x0: -44_000, x1: 40_000, z0: -48_000, z1: 9_000 };
const wide = Math.round((edge.x1 - edge.x0) / cell);
const deep = Math.round((edge.z1 - edge.z0) / cell);
const beside = [1, -1, wide, -wide, wide + 1, wide - 1, 1 - wide, -1 - wide];

export interface Route {
  // The points of the way from here, `step` millimetres apart and at most `many` of them; none if there is no way.
  readonly from: (here: Point, step: number, many: number) => readonly Point[];
}

const indexOf = ({ x, z }: Point): number =>
  Math.max(0, Math.min(deep - 1, Math.floor((z - edge.z0) / cell))) * wide +
  Math.max(0, Math.min(wide - 1, Math.floor((x - edge.x0) / cell)));
const middleOf = (index: number): Point => ({
  x: edge.x0 + ((index % wide) + 0.5) * cell,
  z: edge.z0 + (Math.floor(index / wide) + 0.5) * cell,
});

export function routeTo(goal: Point, state: PlayState): Route {
  const blocking = solids(state);
  const far = new Float32Array(wide * deep).fill(Number.POSITIVE_INFINITY);
  const first = indexOf(goal);
  far[first] = 0;
  let front = [first];
  while (front.length > 0) {
    const next: number[] = [];
    for (const at of front)
      for (const [k, by] of beside.entries()) {
        const to = at + by;
        const column = (at % wide) - (to % wide);
        if (to < 0 || to >= far.length || Math.abs(column) > 1) continue;
        const long = (far[at] ?? 0) + (k < 4 ? 1 : 1.42);
        if (long >= (far[to] ?? 0) - 1e-3) continue;
        if (!standable(middleOf(to), blocking)) continue;
        far[to] = long;
        next.push(to);
      }
    front = next;
  }
  return {
    from(here, step, many) {
      const way: Point[] = [];
      let at = indexOf(here);
      let last: Point = here;
      let gone = 0;
      for (let k = 0; k < 400 && way.length < many; k += 1) {
        let best = at;
        for (const by of beside)
          if ((far[at + by] ?? Number.POSITIVE_INFINITY) < (far[best] ?? 0))
            best = at + by;
        if (best === at) break;
        at = best;
        const to = middleOf(at);
        const long = Math.hypot(to.x - last.x, to.z - last.z);
        for (let t = step - gone; t <= long && way.length < many; t += step)
          way.push({
            x: last.x + ((to.x - last.x) * t) / long,
            z: last.z + ((to.z - last.z) * t) / long,
          });
        gone = (gone + long) % step;
        last = to;
      }
      return way;
    },
  };
}
