import type { Vector3 } from "three";

import type { RunState } from "../rules/types.ts";
import { setScene } from "./space.ts";

// What the hero has its eye on: first whatever is coming at it, then the nearest treasure it could take, and otherwise nothing.
const near = { danger: 4200, treasure: 6500 } as const;

export function eyesOn(
  { darts, items, player, round, snowballs }: RunState,
  into: Vector3,
): Vector3 | null {
  let best: number = near.danger;
  let found = false;
  const look = (x: number, y: number, z: number, most: number): void => {
    const far = Math.hypot(x - player.x, y - player.y);
    if (far >= Math.min(best, most)) return;
    best = far;
    found = true;
    setScene(into, x, y, z);
  };
  for (const { r, vx, vy, x, y } of snowballs) {
    const coming = (player.x - x) * vx + (player.y - y) * vy > 0;
    if (coming) look(x, y, r, near.danger);
  }
  for (const { x, y } of darts) look(x, y, 800, near.danger);
  if (found) return into;
  best = near.treasure;
  for (const { ghost, takenAt, x, y, z } of items)
    if (takenAt < 0 && !(ghost && round === 2)) look(x, y, z, near.treasure);
  return found ? into : null;
}
