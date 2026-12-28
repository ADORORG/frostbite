import { homes, type Home } from "../rules/fighter-types.ts";
import { pick } from "./pick.ts";

// The town as a map, in metres seen from above (north is -z: up on the screen and on the small map). In the middle the plaza and its
// spire, with the ring road going all the way round it; from the ring six avenues run out to six districts, each a round court with its
// buildings round its north side facing in: Downtown, the Strip, the Waterfront, the Parkland, the Farmland and the Undercity. Every hometown
// is a start pad in one of them (a farm by the falls, a penthouse tower, a bench in the park, stairs down to the underground, a
// houseboat, a beach hut...), and the stores, the gyms, three parks (Hodl Park's meditation stones, the Sparring Grounds' practice
// rings and the Hover Park's bowl), the trail up the WAGMI mountain, the stairs down to the Underground's metro, and the Genesis Shuttle
// are spread among them. Nothing here
// is in the rules: walking decides nothing.

export const plaza = { edge: 27.5, ring: 24, spire: 3 } as const;
// How far out the courts' middles are, how far the walkable court goes, where doors are, and where the buildings' faces stand.
export const court = { door: 11.2, face: 13.5, far: 50, walk: 12.6 } as const;
export const avenueHalf = 3.4;

export type District =
  "downtown" | "strip" | "waterfront" | "parkland" | "farmland" | "undercity";

export interface Court {
  readonly id: District;
  readonly name: string;
  // The angle from the town's middle to the court's (x is cos, z is sin), and the court's middle.
  readonly angle: number;
  readonly x: number;
  readonly z: number;
}

const degrees = Math.PI / 180;
export const courts: readonly Court[] = (
  [
    ["downtown", "DOWNTOWN", -90],
    ["strip", "THE STRIP", -30],
    ["waterfront", "THE WATERFRONT", 30],
    ["parkland", "THE PARKLAND", 90],
    ["farmland", "THE FARMLAND", 150],
    ["undercity", "THE UNDERCITY", 210],
  ] as const
).map(([id, name, angle]) => ({
  angle: angle * degrees,
  id,
  name,
  x: Math.cos(angle * degrees) * court.far,
  z: Math.sin(angle * degrees) * court.far,
}));

// Where round a court a building can stand: on its north side, facing south toward the camera (which looks north from behind the
// player), so every front is seen from the street and none stands between the camera and the player; never across the avenue in.
// East and west come last, for the open parks that do not mind being seen side on.
const northSide = [-90, -125, -55, -155, -25, 0, 180].map(
  (angle) => angle * degrees,
);
const turnBetween = (a: number, b: number): number =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export const slotsOf = (at: number): readonly number[] => {
  const entry = pick(courts, at).angle + Math.PI;
  return northSide.filter((angle) => turnBetween(angle, entry) >= 32 * degrees);
};

export interface Front {
  readonly kind:
    "home" | "store" | "park" | "gym" | "shuttle" | "trail" | "metro";
  // Which home (the rules' home number), store, gym or park (0 Hodl Park, 1 the Sparring Grounds, 2 the Hover Park); 0 for the shuttle.
  readonly which: number;
  readonly sign: string;
  readonly court: number;
  readonly slot: number;
}

export const storeNames = [
  "GM CAFÉ",
  "MEMPOOL ARCADE",
  "DRIP SHOP",
  "TAPE RENTAL",
  "BLOCK REALTY",
] as const;
export const gymSigns = [
  "POW GYM",
  "ZK DOJO",
  "CONTRACT LAB",
  "DANCE STUDIO",
] as const;
// Each hometown's start pad, by the rules' home number, and the sign over it.
export const padSigns: Readonly<Record<Home, string>> = {
  badlands: "BADLANDS RANCH",
  exchange: "EXCHANGE TOWER",
  falls: "FALLS FARM",
  foundry: "FOUNDRY LOFTS",
  genesis: "VAULT BUNKER",
  harbor: "HARBOR HOUSEBOAT",
  hype: "HYPE STOOP",
  isles: "ISLE HUT",
  social: "SOCIAL BENCH",
  strip: "STRIP MOTEL",
  swamp: "SWAMP SHACK",
  undercity: "UNDERCITY STAIRS",
  wilds: "WILDS CABIN",
};
const home = (id: Home, at: number, slot: number): Front => ({
  court: at,
  kind: "home",
  sign: padSigns[id],
  slot,
  which: homes.indexOf(id),
});
const store = (which: number, at: number, slot: number): Front => ({
  court: at,
  kind: "store",
  sign: pick(storeNames, which),
  slot,
  which,
});
const gym = (which: number, at: number, slot: number): Front => ({
  court: at,
  kind: "gym",
  sign: pick(gymSigns, which),
  slot,
  which,
});

export const fronts: readonly Front[] = [
  home("exchange", 0, 0),
  gym(2, 0, 1),
  store(0, 0, 2),
  store(2, 0, 3),
  store(4, 0, 4),
  home("strip", 1, 0),
  store(1, 1, 1),
  gym(3, 1, 2),
  store(3, 1, 3),
  home("hype", 1, 4),
  { court: 2, kind: "shuttle", sign: "GENESIS SHUTTLE", slot: 0, which: 0 },
  home("harbor", 2, 1),
  home("isles", 2, 2),
  { court: 2, kind: "park", sign: "HOVER PARK", slot: 3, which: 2 },
  { court: 3, kind: "park", sign: "HODL PARK", slot: 0, which: 0 },
  home("social", 3, 1),
  home("wilds", 3, 2),
  { court: 3, kind: "park", sign: "SPARRING GROUNDS", slot: 3, which: 1 },
  { court: 0, kind: "trail", sign: "WAGMI TRAIL", slot: 6, which: 0 },
  { court: 5, kind: "metro", sign: "THE UNDERGROUND", slot: 5, which: 0 },
  home("falls", 4, 0),
  home("badlands", 4, 1),
  home("swamp", 4, 2),
  home("undercity", 5, 0),
  gym(1, 5, 1),
  gym(0, 5, 2),
  home("foundry", 5, 3),
  home("genesis", 5, 4),
];

export const frontOf = (kind: Front["kind"], which: number): number =>
  fronts.findIndex((front) => front.kind === kind && front.which === which);

// Which way a front's door is from its court's middle (x is cos, z is sin).
export const frontAngle = (at: number): number => {
  const front = pick(fronts, at);
  return pick(slotsOf(front.court), front.slot);
};
export const frontSpan = 34 * degrees;

// A point `radius` out from a court's middle at `angle`.
export function aroundCourt(
  at: number,
  angle: number,
  radius: number,
): readonly [number, number] {
  const where = pick(courts, at);
  return [
    where.x + Math.cos(angle) * radius,
    where.z + Math.sin(angle) * radius,
  ];
}

export const doorAt = (at: number): readonly [number, number] =>
  aroundCourt(pick(fronts, at).court, frontAngle(at), court.door);

// The sky tram's rail goes round over the pavement outside the plaza on these posts, between the avenues.
export const railAt = 30.6;
export const railPosts: readonly (readonly [number, number])[] = Array.from(
  { length: 12 },
  (_, at) => {
    const turn = (at * 30 + 15) * degrees;
    return [Math.cos(turn) * railAt, Math.sin(turn) * railAt] as const;
  },
);
// Each district's gate stands over its avenue where it comes to the court: a post each side.
export const gateAlong = court.far - court.walk - 0.6;
export const gatePosts: readonly (readonly [number, number])[] = courts.flatMap(
  (one) =>
    [-1, 1].map((side) => {
      const off = side * (avenueHalf + 0.55);
      return [
        Math.cos(one.angle) * gateAlong - Math.sin(one.angle) * off,
        Math.sin(one.angle) * gateAlong + Math.cos(one.angle) * off,
      ] as const;
    }),
);

// The district a point is in (null on the plaza and the avenues).
export function districtAt(x: number, z: number): Court | null {
  return (
    courts.find((one) => Math.hypot(x - one.x, z - one.z) <= court.face) ?? null
  );
}

// The front whose door is nearest a point.
export function nearestDoor(x: number, z: number): number {
  let best = 0;
  fronts.forEach((_, at) => {
    const [ax, az] = doorAt(at);
    const [bx, bz] = doorAt(best);
    if (Math.hypot(ax - x, az - z) < Math.hypot(bx - x, bz - z)) best = at;
  });
  return best;
}
