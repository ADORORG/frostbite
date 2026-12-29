import { buildings } from "./city.ts";
import { frontSolids } from "./front-solids.ts";
import { treeSpots } from "./greens.ts";
import { across, face, heightAt, mountainAt } from "./land.ts";
import { thingSolids } from "./street-things.ts";
import { gatePosts, plaza, railPosts } from "./town-map.ts";

// Everything on the island a walker cannot walk through, and nothing else: buildings, tree trunks, lamp posts, benches. Each is a round or
// a turned box on the ground, so high; a walker who meets one slides round it, and the camera comes in front of it.

export interface Round {
  readonly r: number;
  readonly top: number;
  readonly x: number;
  readonly z: number;
}
export interface Block {
  // Half its width and half its depth, and how it is turned (a yaw, as bodies turn).
  readonly d: number;
  readonly top: number;
  readonly turn: number;
  readonly w: number;
  readonly x: number;
  readonly z: number;
}
export type Solid = Round | Block;

export const spire: Round = { r: plaza.spire, top: 24, x: 0, z: 0 };
const solids: readonly Solid[] = [
  spire,
  // The elevator's cab at the tower's foot; the posts of the sky tram's rail; and of the gates over the avenues.
  { d: 0.8, top: 3, turn: 0, w: 0.8, x: 0, z: 4.6 },
  ...railPosts.map(([x, z]) => ({ r: 0.2, top: 9.3, x, z })),
  ...gatePosts.map(([x, z]) => ({ r: 0.2, top: 6, x, z })),
  ...frontSolids(),
  ...buildings.map((one) => ({
    d: one.d / 2,
    top: one.h,
    turn: one.turn,
    w: one.w / 2,
    x: one.x,
    z: one.z,
  })),
  ...treeSpots.map(({ size, x, z }) => ({ r: 0.24 * size, top: 2.4, x, z })),
  ...thingSolids(),
  // The five great letters on the mountain, where `view/scenes/mountain.ts` stands them.
  ...[-2, -1, 0, 1, 2].map((at) => {
    const x = mountainAt.x + face.x * 14 + across.x * at * 8.6;
    const z = mountainAt.z + face.z * 14 + across.z * at * 8.6;
    const turn = Math.atan2(face.x, face.z);
    return { d: 0.8, top: heightAt(x, z) + 10, turn, w: 3.4, x, z };
  }),
];

const reachOf = (one: Solid): number =>
  "r" in one ? one.r : Math.hypot(one.w, one.d);
// Which of them are near each square of the ground, so only those are asked.
const cell = 8;
const keyOf = (x: number, z: number): number =>
  (Math.floor(x / cell) + 500) * 1_000 + Math.floor(z / cell) + 500;
const near = new Map<number, Solid[]>();
for (const one of solids) {
  const wide = reachOf(one) + 1;
  for (let x = one.x - wide; x < one.x + wide + cell; x += cell)
    for (let z = one.z - wide; z < one.z + wide + cell; z += cell) {
      const key = keyOf(Math.min(x, one.x + wide), Math.min(z, one.z + wide));
      const list = near.get(key) ?? [];
      if (!list.includes(one)) list.push(one);
      near.set(key, list);
    }
}
export const solidsNear = (x: number, z: number): readonly Solid[] =>
  near.get(keyOf(x, z)) ?? [];

// How far a point is outside a solid (less than nothing: inside it), and the way straight out of it there.
export function outOf(
  one: Solid,
  x: number,
  z: number,
): readonly [number, number, number] {
  const dx = x - one.x;
  const dz = z - one.z;
  if ("r" in one) {
    const far = Math.hypot(dx, dz);
    return far < 1e-6 ? [-one.r, 1, 0] : [far - one.r, dx / far, dz / far];
  }
  const c = Math.cos(one.turn);
  const s = Math.sin(one.turn);
  // Into the block's own space (its x along its width, its z out of its front).
  const u = dx * c - dz * s;
  const v = dx * s + dz * c;
  const eu = Math.abs(u) - one.w;
  const ev = Math.abs(v) - one.d;
  let nu = 0;
  let nv = 0;
  let far: number;
  if (eu > 0 && ev > 0) {
    far = Math.hypot(eu, ev);
    nu = (Math.sign(u) * eu) / far;
    nv = (Math.sign(v) * ev) / far;
  } else if (eu > ev) {
    far = eu;
    nu = u < 0 ? -1 : 1;
  } else {
    far = ev;
    nv = v < 0 ? -1 : 1;
  }
  return [far, nu * c + nv * s, -nu * s + nv * c];
}

export const bodyWide = 0.36;

// Where a body ends up that wants to be at (x, z): there, or slid out of whatever it is in.
export function settle(
  x: number,
  z: number,
  wide = bodyWide,
): readonly [number, number] {
  let ax = x;
  let az = z;
  for (let pass = 0; pass < 4; pass += 1) {
    let moved = false;
    for (const one of solidsNear(ax, az)) {
      const [far, nx, nz] = outOf(one, ax, az);
      if (far >= wide - 1e-4) continue;
      ax += nx * (wide - far);
      az += nz * (wide - far);
      moved = true;
    }
    if (!moved) break;
  }
  return [ax, az];
}

// Whether a body can stand at a point.
export const free = (x: number, z: number, wide = bodyWide): boolean =>
  solidsNear(x, z).every((one) => outOf(one, x, z)[0] >= wide - 1e-3);

// How much of the way from (x, z), at height `y`, to a point `far` metres off (going up `rise` in all) is clear of solids: 0 to 1. The
// camera sits no further out than this.
export function sightTo(
  x: number,
  y: number,
  z: number,
  dx: number,
  rise: number,
  dz: number,
  far: number,
  wide = 0.3,
): number {
  const steps = Math.max(1, Math.ceil(far / 0.25));
  for (let step = 1; step <= steps; step += 1) {
    const t = step / steps;
    const ax = x + dx * far * t;
    const az = z + dz * far * t;
    const high = y + rise * t;
    const met = solidsNear(ax, az).some(
      (one) =>
        high < one.top && reachOf(one) > 0.6 && outOf(one, ax, az)[0] < wide,
    );
    if (met) return (step - 1) / steps;
  }
  return 1;
}
