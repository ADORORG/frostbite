import { type Building, buildings } from "./city.ts";
import {
  across,
  face,
  heightAt,
  inlandAt,
  mountainAt,
  mountainFoot,
  pier,
} from "./land.ts";
import { scatter } from "./scatter.ts";
import {
  aroundCourt,
  avenueHalf,
  court,
  courts,
  frontAngle,
  frontOf,
  fronts,
  plaza,
  slotsOf,
} from "./town-map.ts";

// The island's trees: a ring of blossom round the plaza, rows down both sides of every avenue, woods thick over the Parkland and thinning
// round the hills, pines at the mountain's foot, and palms along the beaches. The same trees in the same places in every run.

export type TreeKind = "blossom" | "oak" | "palm" | "pine";
export interface TreeSpot {
  readonly kind: TreeKind;
  readonly own: number;
  readonly size: number;
  readonly x: number;
  readonly z: number;
}

const inside = (
  one: Building,
  x: number,
  z: number,
  spare: number,
): boolean => {
  const dx = x - one.x;
  const dz = z - one.z;
  const u = dx * Math.cos(one.turn) - dz * Math.sin(one.turn);
  const v = dx * Math.sin(one.turn) + dz * Math.cos(one.turn);
  return Math.abs(u) < one.w / 2 + spare && Math.abs(v) < one.d / 2 + spare;
};

// Whether something `spare` wide can go at a place: not on a road or a court, before or in any front, nor in a building.
export function open(x: number, z: number, spare: number): boolean {
  if (Math.hypot(x, z) < plaza.edge + spare) return false;
  const along = x * Math.cos(pier.angle) + z * Math.sin(pier.angle);
  const side = -x * Math.sin(pier.angle) + z * Math.cos(pier.angle);
  if (along > 60 && Math.abs(side) < 4 + spare) return false;
  if (buildings.some((one) => inside(one, x, z, spare + 0.8))) return false;
  return courts.every((one, at) => {
    const dx = x - one.x;
    const dz = z - one.z;
    const far = Math.hypot(dx, dz);
    if (far < court.walk + 1 + spare) return false;
    const out = x * Math.cos(one.angle) + z * Math.sin(one.angle);
    const off = Math.abs(-x * Math.sin(one.angle) + z * Math.cos(one.angle));
    if (out > 0 && out < court.far && off < avenueHalf + 0.9 + spare)
      return false;
    if (far > 32) return true;
    // Behind a front is its own ground: a pad, a shop, a park.
    const way = Math.atan2(dz, dx);
    return !fronts.some((front) => {
      if (front.court !== at) return false;
      const own = slotsOf(at)[front.slot] ?? 0;
      return (
        Math.abs(Math.atan2(Math.sin(way - own), Math.cos(way - own))) < 0.34
      );
    });
  });
}

// The side of the mountain its trail goes up (metres out from the crown toward town, and across), kept clear.
export const onTrail = (u: number, v: number): boolean =>
  u > 6 && u < 66 && Math.abs(v) < 17;

// Whether grass grows at a place: anywhere green that nothing is laid or built on.
export function grassy(x: number, z: number): boolean {
  if (Math.hypot(x, z) < plaza.edge + 0.6) return false;
  if (buildings.some((one) => inside(one, x, z, 0.4))) return false;
  const way = Math.atan2(z, x);
  // (The slabs between the city's buildings: as `view/scenes/land-paint.ts` lays them.)
  const slabs = Math.abs(way + 1.08) < 1.06 || Math.abs(way + 2.75) < 0.5;
  if (slabs && Math.hypot(x, z) < 111 && heightAt(x, z) < 1) return false;
  return courts.every((one, at) => {
    const far = Math.hypot(x - one.x, z - one.z);
    // The Parkland's court is a lawn, kept short; every other is paved.
    if (at !== 3 && far < court.walk + 0.9) return false;
    const out = x * Math.cos(one.angle) + z * Math.sin(one.angle);
    const off = Math.abs(-x * Math.sin(one.angle) + z * Math.cos(one.angle));
    return out < 0 || out > court.far || off > avenueHalf + 0.5;
  });
}

function plan(): readonly TreeSpot[] {
  const out: TreeSpot[] = [];
  const add = (kind: TreeKind, x: number, z: number, size: number): void => {
    out.push({ kind, own: scatter(out.length, 21), size, x, z });
  };
  for (let at = 0; at < 10; at += 1) {
    const turn = (at / 10) * Math.PI * 2 + 0.3;
    add("blossom", Math.cos(turn) * 12.5, Math.sin(turn) * 12.5, 0.95);
  }
  for (const one of courts)
    for (let step = 0; step < 3; step += 1)
      for (const side of [-1, 1]) {
        const along = plaza.edge + 2.6 + step * 4;
        const off = side * (avenueHalf + 1.3);
        add(
          "oak",
          Math.cos(one.angle) * along - Math.sin(one.angle) * off,
          Math.sin(one.angle) * along + Math.cos(one.angle) * off,
          1.05,
        );
      }
  // Hodl Park's own, round its pond; and pines up the mountain's flanks, clear of the trail.
  for (const [radius, turn, size] of [
    [17, -0.4, 1.3],
    [20.5, 0.28, 1.15],
    [21.5, -0.1, 1.5],
    [16, 0.46, 1],
  ] as const) {
    const way = frontAngle(frontOf("park", 0)) + turn;
    const [x, z] = aroundCourt(3, way, radius);
    add("oak", x, z, size);
  }
  for (let n = 0; n < 90; n += 1) {
    const u = -50 + scatter(n, 35) * 104;
    const v = (scatter(n, 36) - 0.5) * 100;
    if (onTrail(u, v)) continue;
    const x = mountainAt.x + face.x * u + across.x * v;
    const z = mountainAt.z + face.z * u + across.z * v;
    if (heightAt(x, z) < 24 && open(x, z, 0.8))
      add("pine", x, z, 0.7 + scatter(n, 37) * 0.7);
  }
  const parkland = courts[3];
  for (let n = 0; n < 3_400 && out.length < 460; n += 1) {
    const angle = scatter(n, 31) * Math.PI * 2;
    const radius = 30 + scatter(n, 32) ** 0.6 * 175;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const inland = inlandAt(x, z);
    if (inland < 5) continue;
    const hill = Math.hypot(x - mountainAt.x, z - mountainAt.z);
    const size = 0.9 + scatter(n, 33) * 0.9;
    const park =
      parkland === undefined
        ? 1
        : Math.hypot(x - parkland.x, z - parkland.z * 1.5) / 62;
    // Woods come in clumps, with clearings between.
    const clump = Math.sin(x * 0.07 + 1.4) * Math.cos(z * 0.08) + 0.35;
    const kind: TreeKind =
      inland < 17 ? "palm" : hill < mountainFoot + 24 ? "pine" : "oak";
    const much =
      kind === "palm"
        ? 0.34
        : kind === "pine"
          ? 0.6
          : Math.max(park < 1 ? 0.95 : 0, clump * (radius > 90 ? 0.8 : 0.4));
    if (scatter(n, 34) >= much || !open(x, z, 0.8)) continue;
    // The mountain's face and its trail are left clear.
    if (hill < mountainFoot && heightAt(x, z) > 2.4) continue;
    if (out.some((one) => Math.hypot(one.x - x, one.z - z) < 3.1)) continue;
    add(kind, x, z, size);
  }
  return out;
}
export const treeSpots: readonly TreeSpot[] = plan();
