import { Vector3 } from "three";

import type { Box } from "../rules/geometry.ts";
import { roomIds, rooms } from "../rules/level.ts";
import { floorsOf, grounds, loft } from "../rules/places.ts";
import type { PlayState } from "../rules/types.ts";
import { fixedSolids, solids } from "../rules/world.ts";
import type { Framing } from "./camera.ts";
import { heights } from "./world/halls.ts";

// Where there is room for the camera: inside the halls, clear of walls, shut gates and the vault; and, when the dragon has its back to a
// wall, which way round there is room to stand and still see it.
// What stands across the way as the story goes (gates, vines not yet burnt, rubble), which the camera keeps to its own side of.
export const gates = (state: PlayState): readonly Box[] =>
  solids(state).filter((solid) => !fixedSolids.includes(solid));

// The places apart from the Depths, and how high the camera may go in each (metres).
const annexes: readonly (readonly [Box, number])[] = [
  [loft, 12],
  [grounds, 12],
  ...floorsOf.map((floor) => [floor, 9.4] as const),
];

// Closer to a wall than the dragon's own body can come, so the dragon's head is always inside.
const margin = 0.25;
const gatePad = 0.2;

// Whether a point (metres) is inside the halls, clear of the walls and of anything `shut` (gates, vines and rubble standing; boxes in
// millimetres), and under the vault.
export function inside(
  point: Vector3,
  fence = Number.POSITIVE_INFINITY,
  shut: readonly Box[] = [],
): boolean {
  if (point.x >= fence) return false;
  const gated = shut.some(
    (gate) =>
      point.x > gate.x0 / 1000 - gatePad &&
      point.x < gate.x1 / 1000 + gatePad &&
      point.z > gate.z0 / 1000 - gatePad &&
      point.z < gate.z1 / 1000 + gatePad,
  );
  if (gated) return false;
  const within = (room: Box, top: number): boolean =>
    point.x > room.x0 / 1000 + margin &&
    point.x < room.x1 / 1000 - margin &&
    point.z > room.z0 / 1000 + margin &&
    point.z < room.z1 / 1000 - margin &&
    point.y < top;
  return Math.abs(point.z) > 100
    ? annexes.some(([room, top]) => within(room, top))
    : roomIds.some((id) =>
        within(rooms[id], id === "outside" ? 40 : heights[id] - 0.35),
      );
}

// The furthest point from `from` toward `want` that stays inside the halls, found by walking out in five-centimetre steps and stopping at
// the first that is not, so it never passes through a wall into the room beyond.
export function pulledIn(
  from: Vector3,
  want: Vector3,
  fence = Number.POSITIVE_INFINITY,
  shut: readonly Box[] = [],
): Vector3 {
  const steps = Math.max(1, Math.ceil(from.distanceTo(want) / 0.05));
  const probe = new Vector3();
  let kept = 0;
  for (let i = 1; i <= steps; i += 1) {
    probe.copy(from).lerp(want, i / steps);
    if (!inside(probe, fence, shut)) break;
    kept = i / steps;
  }
  return kept === 1 ? want.clone() : from.clone().lerp(want, kept * 0.92);
}

// Whether something solid standing in the halls (a pillar, a brazier, a rune stone, a pedestal, the nest, the incubator) is between two
// points, seen from above.
export function propBetween(from: Vector3, to: Vector3): boolean {
  return fixedSolids.some((solid) => {
    const x0 = solid.x0 / 1000 - 0.08;
    const x1 = solid.x1 / 1000 + 0.08;
    const z0 = solid.z0 / 1000 - 0.08;
    const z1 = solid.z1 / 1000 + 0.08;
    let enter = 0;
    let leave = 1;
    for (const [start, end, low, high] of [
      [from.x, to.x, x0, x1],
      [from.z, to.z, z0, z1],
    ] as const) {
      const span = end - start;
      if (Math.abs(span) < 1e-9) {
        if (start < low || start > high) return false;
        continue;
      }
      const a = (low - start) / span;
      const b = (high - start) / span;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    return enter <= leave;
  });
}

// Which side of the dragon's face has more room for the idle shot (and no prop in the way): 1 for its left, -1 for its right.
export function roomFor(
  at: Vector3,
  yaw: number,
  framing: Framing,
  fence: number,
  shut: readonly Box[],
): number {
  const anchor = new Vector3(at.x, at.y + 0.9, at.z);
  const room = (sign: number): number => {
    const around = yaw + Math.PI + Math.PI - sign * (Math.PI - framing.round);
    const want = new Vector3(
      at.x + Math.sin(around) * framing.out,
      at.y + framing.up,
      at.z - Math.cos(around) * framing.out,
    );
    const seen = pulledIn(anchor, want, fence, shut);
    return seen.distanceTo(anchor) - (propBetween(seen, anchor) ? 3 : 0);
  };
  return room(1) >= room(-1) - 0.05 ? 1 : -1;
}

// How far aside the camera must swing so there is room to see the dragon by: nothing while there is room where it wants to stand, else the
// least turn either way that has some, leaning toward the way it is swung already.
const swings = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6];
export function swingFor(
  anchor: Vector3,
  standAt: (swing: number) => Vector3,
  now: number,
  fence: number,
  shut: readonly Box[],
  standing = false,
): number {
  const enough = standing ? 1.5 : 1.9;
  let best = 0;
  let worth = Number.NEGATIVE_INFINITY;
  for (const swing of swings) {
    const seen = pulledIn(anchor, standAt(swing), fence, shut);
    const room = Math.min(enough, seen.distanceTo(anchor));
    const hidden = propBetween(seen, anchor);
    // Walking, a pillar is soon passed; standing, the dragon must be in sight.
    if (swing === 0 && room >= enough && !(standing && hidden)) return 0;
    const value =
      room -
      0.32 * Math.abs(swing) -
      0.12 * Math.abs(swing - now) -
      (hidden ? 1.2 : 0);
    if (value > worth) {
      worth = value;
      best = swing;
    }
  }
  return best;
}
