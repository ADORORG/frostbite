import { Vector3 } from "three";

import { type Point, zoneAt } from "../rules/geometry.ts";
import { greyAt, greyHomes } from "../rules/greys.ts";
import { familySpots, places } from "../rules/layout.ts";
import type { PlayState } from "../rules/types.ts";
import type { Next } from "../script/onward.ts";

// Where the story goes next, as Savage Vision shows it and Sparky leans toward it: the tree until it is touched, the lamp until Sparky is
// forged, then the first of the family still lost, a thread lying where a grey one was healed, the nearest grey one still unhealed, the
// loom once all six threads are in, and at the last the hill. And the way there through the house's doorways, never through a wall.
const near = (from: Point, options: readonly Point[]): Point | null => {
  let best: Point | null = null;
  let bestFar = Number.POSITIVE_INFINITY;
  for (const option of options) {
    const far = (option.x - from.x) ** 2 + (option.z - from.z) ** 2;
    if (far < bestFar) {
      best = option;
      bestFar = far;
    }
  }
  return best;
};

// The order the family is looked for in: from the tree in the hall outward (the office, the porch, the meadow), so the way on never changes
// its mind as the lead walks. Any of them may be found first.
const findingOrder = ["heerah", "ali", "kai", "zora"] as const;

// What the story waits for next, and where it is.
export function nextOf(
  state: PlayState,
): { readonly at: Point; readonly what: Next } | null {
  if (state.lead === null || state.ended) return null;
  if (!state.touchedTree) return { at: places.tree, what: "tree" };
  if (!state.sparky) return { at: places.lamp, what: "lamp" };
  const hero = findingOrder.find(
    (one) => one !== state.lead && !state.party.includes(one),
  );
  if (hero !== undefined) return { at: familySpots[hero], what: hero };
  const threads = state.greys
    .filter((grey) => grey.thread === 1)
    .map((grey) => ({ x: grey.dropX, z: grey.dropZ }));
  const thread = near(state, threads);
  if (thread !== null) return { at: thread, what: "thread" };
  const greys = state.greys.flatMap((grey, index) => {
    const home = greyHomes[index];
    return grey.healed || home === undefined
      ? []
      : [greyAt(home, grey.spot, grey.phase, state.tick)];
  });
  const grey = near(state, greys);
  if (grey !== null) return { at: grey, what: "grey" };
  if (!state.jackets) return { at: places.loom, what: "loom" };
  return { at: places.hill, what: "hill" };
}

export const goalOf = (state: PlayState): Point | null =>
  nextOf(state)?.at ?? null;

// The doorway between a room and the hall (or, for the meadow, the front door), as a point either side of it.
const doorways: Readonly<Record<string, readonly [Point, Point]>> = {
  kids: [
    { x: -3_700, z: 10_300 },
    { x: -2_300, z: 10_300 },
  ],
  kitchen: [
    { x: -3_700, z: 3_100 },
    { x: -2_300, z: 3_100 },
  ],
  meadow: [
    { x: 0, z: -900 },
    { x: 0, z: 700 },
  ],
  office: [
    { x: 3_700, z: 3_100 },
    { x: 2_300, z: 3_100 },
  ],
  parents: [
    { x: 3_700, z: 10_300 },
    { x: 2_300, z: 10_300 },
  ],
};

// Round the ancestor tree rather than through it: the point beside its trunk to pass, where a straight way across the hall would run into
// it (null where it does not, or where the way begins or ends at the tree).
const wideBerth = 1_350;
function pastTheTree(from: Point, to: Point): Point | null {
  const { tree } = places;
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const long = dx * dx + dz * dz;
  const far = (at: Point): number => Math.hypot(at.x - tree.x, at.z - tree.z);
  if (long === 0 || far(from) < wideBerth || far(to) < wideBerth) return null;
  const t = Math.max(
    0,
    Math.min(1, ((tree.x - from.x) * dx + (tree.z - from.z) * dz) / long),
  );
  const nearest = { x: from.x + dx * t, z: from.z + dz * t };
  if (far(nearest) >= wideBerth || zoneAt(nearest) !== "hall") return null;
  // On the side it leans to already; dead on, the side it is going to.
  const lean = nearest.x === tree.x ? to.x : nearest.x - tree.x;
  return { x: tree.x + (lean < 0 ? -1_700 : 1_700), z: tree.z };
}

// The way from one point to another, in metres a little above the floor: out of the first room by its doorway, across the hall (round the
// tree), in by the other room's doorway.
export function routeOf(from: Point, to: Point, height = 0.15): Vector3[] {
  const start = zoneAt(from);
  const end = zoneAt(to);
  const points: Point[] = [from];
  if (start !== end) {
    const out = doorways[start];
    if (out !== undefined) points.push(out[0], out[1]);
    const into = doorways[end];
    if (into !== undefined) points.push(into[1], into[0]);
  }
  points.push(to);
  const past = points.flatMap((point, k) => {
    const next = points[k + 1];
    const round = next === undefined ? null : pastTheTree(point, next);
    return round === null ? [point] : [point, round];
  });
  return past.map(
    (point) => new Vector3(point.x / 1000, height, point.z / 1000),
  );
}

// The way (an angle) to set off from where the lead stands to where the story goes next, if it goes anywhere.
export function wayOn(state: PlayState): number | null {
  const goal = goalOf(state);
  if (goal === null) return null;
  const to = alongRoute(routeOf(state, goal), 2.4);
  return Math.atan2(to.x - state.x / 1000, to.z - state.z / 1000);
}

// The point a distance along a route from its start (its end, if the route is shorter).
export function alongRoute(
  route: readonly Vector3[],
  distance: number,
): Vector3 {
  let left = distance;
  for (let index = 1; index < route.length; index += 1) {
    const from = route[index - 1];
    const to = route[index];
    if (from === undefined || to === undefined) break;
    const length = from.distanceTo(to);
    if (left <= length)
      return from.clone().lerp(to, length === 0 ? 0 : left / length);
    left -= length;
  }
  return (route[route.length - 1] ?? new Vector3()).clone();
}
