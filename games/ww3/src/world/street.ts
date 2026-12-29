// The town as a place to walk (the map itself, its districts and their fronts, is `town-map.ts`; finding the way about it is
// `nav.ts`): the rooms inside a store or the home, and every spot where something can be done: a door, a neighbour to talk to, the
// counter, the TV, the bed, the way back out. The view builds the town from these, and the page walks it, so the two always agree. None
// of it is in the rules: walking decides nothing; going through a door makes the choice the Road records.

import { aroundCourt, courts, doorAt, fronts } from "./town-map.ts";
import { pick } from "./pick.ts";

export {
  court,
  courts,
  doorAt,
  frontAngle,
  frontOf,
  fronts,
  frontSpan,
  gymSigns,
  padSigns,
  plaza,
  storeNames,
  type Court,
  type District,
  type Front,
} from "./town-map.ts";

// The town, inside a store, at the start pad, or down in the Underground's metro station.
export type Where = "town" | "store" | "home" | "under";

export interface Bounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

// The rooms, as boxes (outdoors, the whole island is open: `land.ts`, `solids.ts`).
export const rooms: Readonly<Record<Exclude<Where, "town">, Bounds>> = {
  home: { maxX: 5.8, maxZ: 4.4, minX: -5.8, minZ: -1.2 },
  store: { maxX: 5.6, maxZ: 4.4, minX: -5.6, minZ: -1.6 },
  under: { maxX: 10.5, maxZ: 4.4, minX: -10.5, minZ: -2.6 },
};

// Where three wrestlers from the player's hometown hang about town: on the plaza, on the Strip, and in the Parkland.
export const neighbourSpots: readonly (readonly [number, number])[] = [
  [-7, 15],
  aroundCourt(1, pick(courts, 1).angle + Math.PI * 0.8, 6),
  aroundCourt(3, pick(courts, 3).angle - Math.PI * 0.75, 6),
];

export type Spot =
  | { readonly kind: "front"; readonly at: number }
  | { readonly kind: "neighbour"; readonly at: number }
  | { readonly kind: "counter" }
  | { readonly kind: "tv" }
  | { readonly kind: "bed" }
  | { readonly kind: "train" }
  | { readonly kind: "challenger"; readonly venue: number }
  | { readonly kind: "lift" }
  | { readonly kind: "takings" }
  | { readonly kind: "roof" }
  | { readonly kind: "exit" };

// The Mempool Arcade, among the stores; and where a local waits to square up, on the Undercity's platform and in the arcade.
export const arcadeStore = 1;
// The spire's glass elevator door on the plaza; at home, the takings and (in the penthouse and up) the stairs to the roof.
export const liftDoor: readonly [number, number] = [0, 6.4];
export const takingsAt: readonly [number, number] = [4.4, -0.6];
export const roofStairs: readonly [number, number] = [4.6, 3.0];
const highHome = 3;
export const challengerAt: Readonly<
  Record<"under" | "store", readonly [number, number]>
> = { store: [-3.4, 0.6], under: [-6.4, 1.2] };

// Every spot in a place: what it is, where, and how near counts as at it.
export function spotsIn(
  where: Where,
  store = -1,
  home = 0,
): readonly (readonly [Spot, number, number, number])[] {
  if (where === "town")
    return [
      [{ kind: "lift" }, ...liftDoor, 1.5],
      ...fronts.map(
        (_, at) => [{ at, kind: "front" }, ...doorAt(at), 1.7] as const,
      ),
      ...neighbourSpots.map(
        ([x, z], at) => [{ at, kind: "neighbour" }, x, z, 1.6] as const,
      ),
    ];
  const out = [[{ kind: "exit" }, 0, 4.2, 1.3]] as const;
  const challenger = (at: "store" | "under") =>
    [
      { kind: "challenger", venue: at === "under" ? 1 : 2 },
      ...challengerAt[at],
      1.4,
    ] as const;
  if (where === "store")
    return [
      [{ kind: "counter" }, 2.6, -1.4, 1.5],
      ...(store === arcadeStore ? [challenger("store")] : []),
      ...out,
    ];
  if (where === "under")
    return [[{ kind: "train" }, 0, -2.4, 2.4], challenger("under"), ...out];
  return [
    [{ kind: "tv" }, -0.2, -1.0, 1.5],
    [{ kind: "bed" }, -4, -0.9, 1.6],
    [{ kind: "takings" }, ...takingsAt, 1.3],
    ...(home >= highHome
      ? [[{ kind: "roof" }, ...roofStairs, 1.2] as const]
      : []),
    ...out,
  ];
}

// The spot nearest (x, z) within its reach, if any.
export function spotAt(
  where: Where,
  x: number,
  z: number,
  store = -1,
  home = 0,
): Spot | null {
  let best: Spot | null = null;
  let bestDistance = Infinity;
  for (const [spot, sx, sz, reach] of spotsIn(where, store, home)) {
    const distance = Math.hypot(sx - x, sz - z);
    if (distance <= reach && distance < bestDistance) {
      best = spot;
      bestDistance = distance;
    }
  }
  return best;
}

// The shortest turn from angle `a` to angle `b`, -π to π.
export function turnTo(a: number, b: number): number {
  let delta = (b - a) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}
