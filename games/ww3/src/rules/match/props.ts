import { body } from "../constants.ts";
import { centres, mainRing, ringFloor } from "../arena.ts";
import { isqrt } from "../geometry.ts";
import { knockDown } from "./land.ts";
import { emit } from "./shared.ts";
import { event, mode, stip, type MatchState, type Prop } from "./types.ts";

// Brawls: a fight out in the town, on the Undercity's platform or in the Mempool Arcade, with no ring and no ropes, only a ring of
// onlookers round the main ring's floor who shove anyone back in, and the place's own things in the way. Nobody walks through a
// bench or a cabinet (a step slides along it); anyone whipped, thrown or knocked into one crashes into it, which hurts and floors them,
// and three crashes break it, after which it is only wreckage underfoot. The rest of the arena (the other rings, the walkways and
// their fences) is not there at all.

// The places a brawl is fought: the platform, the arcade, and the roof over the spire's penthouse (a private match: no gathering, the
// railing round the roof for onlookers, and its air units, vent and skylight in the way).
export const venue = { arcade: 2, ring: 0, roof: 3, subway: 1 } as const;
export const venues = 3;
export const propKind = {
  air: 5,
  bench: 0,
  bin: 1,
  cabinet: 3,
  prizes: 4,
  skylight: 7,
  ticket: 2,
  vent: 6,
} as const;
export const propHits = 3;
export const crashBase = 30;
const crashDown = 46;
const crashCooldown = 20;

// Each place's things: kind, and the middle and half-widths in mm from the main ring's middle (z toward the camera's side). The
// arcade's two cabinets are the middle row of its own; its prize bin, the platform's bench, bin and ticket machine are added for the
// fight.
const layouts: readonly (readonly (readonly [
  number,
  number,
  number,
  number,
  number,
])[])[] = [
  [],
  [
    [propKind.bench, 0, -1_800, 900, 250],
    [propKind.bin, -1_800, -900, 230, 230],
    [propKind.ticket, 2_000, -700, 260, 260],
  ],
  [
    [propKind.cabinet, -1_200, -1_000, 500, 400],
    [propKind.cabinet, 1_200, -1_000, 500, 400],
    [propKind.prizes, 1_900, 1_500, 350, 350],
  ],
  [
    [propKind.air, -1_500, -1_300, 450, 350],
    [propKind.vent, 1_600, -1_200, 250, 250],
    [propKind.skylight, 0, 1_900, 600, 300],
  ],
];

export function propsFor(where: number): Prop[] {
  const [cx, cz] = centres[mainRing] ?? [0, 0];
  return (layouts[where] ?? []).map(([kind, dx, dz, hx, hz]) => ({
    at: -crashCooldown,
    hits: propHits,
    hx,
    hz,
    kind,
    x: cx + dx,
    z: cz + dz,
  }));
}

const standing = (prop: Prop): boolean => prop.hits > 0;

// Is a body standing at (x, z) inside a thing that still stands?
const inside = (prop: Prop, x: number, z: number): boolean =>
  Math.abs(x - prop.x) < prop.hx + body &&
  Math.abs(z - prop.z) < prop.hz + body;

export const blocked = (match: MatchState, x: number, z: number): boolean =>
  match.props.some((prop) => standing(prop) && inside(prop, x, z));

// On the main ring's floor, inside the onlookers.
export function inCircle(x: number, z: number): boolean {
  const [cx, cz] = centres[mainRing] ?? [0, 0];
  return (x - cx) * (x - cx) + (z - cz) * (z - cz) <= ringFloor * ringFloor;
}

// Where a step from (fx, fz) toward (x, z) ends in a brawl: all the way, or sliding along whatever is in the way, or nowhere.
export function brawlStep(
  match: MatchState,
  fx: number,
  fz: number,
  x: number,
  z: number,
): readonly [number, number] {
  const fine = (px: number, pz: number): boolean =>
    inCircle(px, pz) && !blocked(match, px, pz);
  if (fine(x, z)) return [x, z];
  if (fine(x, fz)) return [x, fz];
  if (fine(fx, z)) return [fx, z];
  return [fx, fz];
}

// The onlookers shove anyone outside their circle back onto its edge.
function shoveIn(x: number, z: number): readonly [number, number] {
  if (inCircle(x, z)) return [x, z];
  const [cx, cz] = centres[mainRing] ?? [0, 0];
  const length = Math.max(1, isqrt((x - cx) * (x - cx) + (z - cz) * (z - cz)));
  return [
    cx + Math.trunc(((x - cx) * ringFloor) / length),
    cz + Math.trunc(((z - cz) * ringFloor) / length),
  ];
}

// Out of a thing by its nearest side.
function pushOut(prop: Prop, x: number, z: number): readonly [number, number] {
  const right = prop.x + prop.hx + body - x;
  const left = x - (prop.x - prop.hx - body);
  const near = prop.z + prop.hz + body - z;
  const far = z - (prop.z - prop.hz - body);
  const least = Math.min(right, left, near, far);
  if (least === right) return [x + right, z];
  if (least === left) return [x - left, z];
  if (least === near) return [x, z + near];
  return [x, z - far];
}

const flying = new Set<number>([
  mode.whipped,
  mode.tossed,
  mode.stagger,
  mode.dive,
]);

// Each tick of a brawl, after everyone has moved: back inside the circle, and out of anything they were sent into (a crash, if they
// were flying, and a break on the third).
export function brawlTick(match: MatchState): void {
  if (match.stip !== stip.brawl) return;
  match.wrestlers.forEach((wrestler, index) => {
    if (wrestler.mode === mode.out) return;
    [wrestler.x, wrestler.z] = shoveIn(wrestler.x, wrestler.z);
    const prop = match.props.find(
      (each) => standing(each) && inside(each, wrestler.x, wrestler.z),
    );
    if (prop === undefined) return;
    [wrestler.x, wrestler.z] = shoveIn(
      ...pushOut(prop, wrestler.x, wrestler.z),
    );
    if (!flying.has(wrestler.mode) || match.tick - prop.at < crashCooldown)
      return;
    prop.at = match.tick;
    prop.hits -= 1;
    const hard = Math.max(12, crashBase - wrestler.tou * 2);
    wrestler.health = Math.max(
      0,
      wrestler.health -
        (wrestler.flowing > 0 ? 6 : wrestler.armour > 0 ? hard >> 1 : hard),
    );
    knockDown(match, index, crashDown);
    emit(match, event.crash, index);
    if (prop.hits === 0) emit(match, event.smash, match.props.indexOf(prop));
  });
}
