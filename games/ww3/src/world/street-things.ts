import {
  across,
  face,
  heightAt,
  inlandAt,
  mountainAt,
  pier,
  shoreAt,
} from "./land.ts";
import { onTrail, open } from "./greens.ts";
import { scatter } from "./scatter.ts";
import type { Solid } from "./solids.ts";
import { aroundCourt, avenueHalf, courts, plaza } from "./town-map.ts";

// What stands about the island, and where: street lamps, benches, planters and market stalls in town; parasols and boulders on the beach;
// hay and windmills in the Farmland's fields; containers and a crane on the Undercity's quay; a lighthouse on the eastern head, and a ring
// of standing stones on the hill behind the Parkland. The view draws them, the walker walks round them, and people sit on the benches.

export type ThingKind =
  | "bench"
  | "boulder"
  | "container"
  | "crane"
  | "hay"
  | "lamp"
  | "lighthouse"
  | "parasol"
  | "planter"
  | "stall"
  | "stone"
  | "windmill";
export interface Thing {
  readonly kind: ThingKind;
  readonly own: number;
  readonly size: number;
  readonly turn: number;
  readonly x: number;
  readonly z: number;
}

// How each stands in the way: half its width and depth for a box, or how far round it is; and how high.
const bulk: Readonly<
  Record<
    ThingKind,
    readonly [number, number] | readonly [number, number, number]
  >
> = {
  bench: [0.9, 0.3, 0.9],
  boulder: [0.8, 1.2],
  container: [3, 1.25, 2.6],
  crane: [1.6, 1.6, 30],
  hay: [0.75, 1.4],
  lamp: [0.1, 5],
  lighthouse: [2.6, 24],
  parasol: [0.06, 2.4],
  planter: [0.7, 0.8],
  stall: [1.4, 0.8, 2.6],
  stone: [0.45, 3],
  windmill: [0.6, 20],
};

function plan(): readonly Thing[] {
  const out: Thing[] = [];
  const add = (
    kind: ThingKind,
    x: number,
    z: number,
    turn = 0,
    size = 1,
  ): void => {
    out.push({ kind, own: scatter(out.length, 41), size, turn, x, z });
  };
  // Facing the middle of town from (x, z).
  const inward = (x: number, z: number): number => Math.atan2(-x, -z);
  for (let at = 0; at < 12; at += 1) {
    const turn = ((at + 0.5) / 12) * Math.PI * 2;
    add("lamp", Math.cos(turn) * 20.4, Math.sin(turn) * 20.4, turn);
  }
  for (let at = 0; at < 8; at += 1) {
    const turn = ((at + 0.5) / 8) * Math.PI * 2;
    const [x, z] = [Math.cos(turn) * 9.4, Math.sin(turn) * 9.4];
    add("bench", x, z, inward(x, z));
    const [px, pz] = [Math.cos(turn + 0.2) * 10.4, Math.sin(turn + 0.2) * 10.4];
    add("planter", px, pz);
  }
  for (const turn of [0.5, 0.86, 2.3, 2.66]) {
    const [x, z] = [Math.cos(turn) * 16.6, Math.sin(turn) * 16.6];
    add("stall", x, z, inward(x, z));
  }
  courts.forEach((one, at) => {
    for (const side of [-1, 1])
      for (const along of [plaza.edge + 0.6, plaza.edge + 8.6]) {
        const off = side * (avenueHalf + 0.5);
        add(
          "lamp",
          Math.cos(one.angle) * along - Math.sin(one.angle) * off,
          Math.sin(one.angle) * along + Math.cos(one.angle) * off,
          side > 0 ? one.angle - Math.PI / 2 : one.angle + Math.PI / 2,
        );
      }
    // Two benches and two planters on each court's near side, looking across it at the fronts.
    for (const turn of [0.62, -0.62]) {
      const [x, z] = aroundCourt(at, one.angle + Math.PI + turn, 10.4);
      add("bench", x, z, Math.atan2(one.x - x, one.z - z));
      const [px, pz] = aroundCourt(at, one.angle + Math.PI + turn * 1.32, 10.8);
      add("planter", px, pz);
      const [lx, lz] = aroundCourt(at, one.angle + Math.PI + turn * 1.6, 12.4);
      add("lamp", lx, lz, Math.atan2(one.x - lx, one.z - lz));
    }
  });
  // Along the shore: parasols where it is sunny, boulders where it is not.
  for (let n = 0; n < 220; n += 1) {
    const angle = scatter(n, 42) * Math.PI * 2;
    const sunny = angle > 5.4 || angle < 1.9;
    const radius = shoreAt(angle) - (sunny ? 6 : -4) - scatter(n, 43) * 9;
    const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    if (!open(x, z, 1.5)) continue;
    if (out.some((one) => Math.hypot(one.x - x, one.z - z) < 5)) continue;
    if (sunny && n % 3 !== 0) add("parasol", x, z, inward(x, z) + Math.PI);
    else add("boulder", x, z, n, 0.6 + scatter(n, 44) * 1.3);
  }
  for (let n = 0; n < 60; n += 1) {
    const u = -46 + scatter(n, 48) * 96;
    const v = (scatter(n, 49) - 0.5) * 92;
    const x = mountainAt.x + face.x * u + across.x * v;
    const z = mountainAt.z + face.z * u + across.z * v;
    if (!onTrail(u, v) && open(x, z, 1.4))
      add("boulder", x, z, n, 0.7 + scatter(n, 50) * 1.7);
  }
  // The Farmland's fields.
  for (let n = 0; n < 26; n += 1) {
    const x = -98 + (scatter(n, 45) - 0.5) * 44;
    const z = 58 + (scatter(n, 46) - 0.5) * 40;
    if (inlandAt(x, z) > 14 && open(x, z, 1.2))
      add("hay", x, z, scatter(n, 47) * 3);
  }
  for (const [x, z] of [
    [-103, 34],
    [-86, 74],
    [-68, 92],
  ] as const)
    add("windmill", x, z, inward(x, z));
  // The Undercity's quay.
  for (let n = 0; n < 11; n += 1)
    add(
      "container",
      -101 - (n % 3) * 7,
      -20 + Math.floor(n / 3) * 4.2,
      Math.PI / 2,
    );
  add("crane", -122, -4, inward(-122, -4));
  // The eastern head's lighthouse, and the standing stones on the Parkland's hill.
  const head = shoreAt(-0.42) - 13;
  add("lighthouse", Math.cos(-0.42) * head, Math.sin(-0.42) * head);
  for (let at = 0; at < 9; at += 1) {
    const turn = (at / 9) * Math.PI * 2;
    add("stone", 26 + Math.cos(turn) * 6, 112 + Math.sin(turn) * 6, -turn);
  }
  // Benches with a view, up on the hills and at the end of the pier.
  for (const [x, z] of [
    [20, 104],
    [-30, 108],
    [96, -34],
    [-70, 66],
  ] as const)
    add("bench", x, z, inward(x, z) + Math.PI);
  const end = pier.to - 1.2;
  add(
    "bench",
    Math.cos(pier.angle) * end,
    Math.sin(pier.angle) * end,
    Math.PI / 2 - pier.angle,
  );
  return out;
}
export const things: readonly Thing[] = plan();

export const thingSolids = (): Solid[] =>
  things.map(({ kind, size, turn, x, z }) => {
    const [first, second, third] = bulk[kind];
    return third === undefined
      ? { r: first * size, top: heightAt(x, z) + second * size, x, z }
      : { d: second, top: heightAt(x, z) + third, turn, w: first, x, z };
  });
