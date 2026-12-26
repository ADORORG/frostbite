import { at, headings, type Point } from "./geometry.ts";
import type { PlayState } from "./types.ts";

// The fat fuel hoses across the engine floor, from each tank in to the rocket: too thick to step over, so the dragon hops them. Each is a
// line of places along the floor (the hose itself is laid through the same ones, `view/lair/tanks.ts`).
const line = (...xz: readonly (readonly [number, number])[]): Point[] =>
  xz.map(([x, z]) => at(x, z));
export const hoses: readonly (readonly Point[])[] = [
  line(
    [-13_100, -268_500],
    [-11_346, -268_483],
    [-9_733, -267_796],
    [-8_198, -266_870],
    [-6_874, -265_724],
    [-5_657, -264_406],
    [-4_495, -263_091],
    [-3_185, -261_931],
  ),
  line(
    [-13_100, -262_000],
    [-11_744, -262_097],
    [-10_382, -261_931],
    [-9_030, -261_689],
    [-7_649, -261_431],
    [-6_304, -261_157],
    [-4_960, -260_872],
    [-3_648, -260_621],
  ),
  line(
    [-13_100, -255_500],
    [-11_650, -255_647],
    [-10_350, -256_270],
    [-9_059, -256_990],
    [-7_725, -257_623],
    [-6_342, -258_141],
    [-4_973, -258_601],
    [-3_594, -259_023],
  ),
  line(
    [13_100, -268_500],
    [11_362, -268_465],
    [9_809, -267_670],
    [8_325, -266_678],
    [6_984, -265_563],
    [5_721, -264_302],
    [4_508, -263_045],
    [3_171, -261_927],
  ),
  line(
    [13_100, -262_000],
    [11_740, -262_099],
    [10_365, -262_039],
    [8_995, -261_908],
    [7_606, -261_677],
    [6_277, -261_320],
    [4_960, -260_921],
    [3_656, -260_616],
  ),
  line(
    [13_100, -255_500],
    [11_650, -255_646],
    [10_341, -256_249],
    [9_041, -256_949],
    [7_704, -257_574],
    [6_327, -258_107],
    [4_967, -258_590],
    [3_593, -259_025],
  ),
];
// How near the middle of one the dragon's own middle can come.
export const hoseReach = 400;

// The square of how far a place is from the straight between two others, in whole millimetres (the foot of it found in thousandths).
function offSquared(from: Point, a: Point, b: Point): number {
  const [ex, ez] = [b.x - a.x, b.z - a.z];
  const [wx, wz] = [from.x - a.x, from.z - a.z];
  const along = Math.max(
    0,
    Math.min(
      1_000,
      Math.trunc((1_000 * (wx * ex + wz * ez)) / (ex * ex + ez * ez)),
    ),
  );
  const dx = wx - Math.trunc((ex * along) / 1_000);
  const dz = wz - Math.trunc((ez * along) / 1_000);
  return dx * dx + dz * dz;
}
// How near a place is to the nearest hose, squared.
export function toHose(where: Point): number {
  let least = Number.MAX_SAFE_INTEGER;
  for (const hose of hoses)
    for (let k = 0; k + 1 < hose.length; k += 1) {
      const [a, b] = [hose[k], hose[k + 1]];
      if (a !== undefined && b !== undefined)
        least = Math.min(least, offSquared(where, a, b));
    }
  return least;
}

// Whether a step on foot would be up against a hose: only ever nearer, so one that lands on a hose can always step off it.
export function tripped(state: PlayState, to: Point): boolean {
  if (state.lair?.stage !== 1 || state.phase !== "lair") return false;
  if (state.airborne > 0) return false;
  const near = toHose(to);
  return near < hoseReach * hoseReach && near < toHose(state);
}

// Whether there is one just ahead, the way it is going, for whoever is to say so (or to hop).
export function hoseAhead(state: PlayState, far: number): boolean {
  if (state.lair?.stage !== 1 || state.phase !== "lair") return false;
  const [hx, hz] = headings[state.way < 0 ? state.facing : state.way] ?? [0, 0];
  const now = toHose(state);
  for (let on = 200; on <= far; on += 200) {
    const next = toHose({
      x: state.x + Math.trunc((hx * on) / 1_000),
      z: state.z + Math.trunc((hz * on) / 1_000),
    });
    if (next < hoseReach * hoseReach && next < now) return true;
  }
  return false;
}
