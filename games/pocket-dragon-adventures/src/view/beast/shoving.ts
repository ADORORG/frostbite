import { bodyRadius } from "../../rules/constants.ts";
import { headings } from "../../rules/geometry.ts";
import { has } from "../../rules/state.ts";
import { stoneRadius } from "../../rules/stones.ts";
import type { PlayState } from "../../rules/types.ts";
import {
  blendInto,
  ease,
  neutral,
  pawFL,
  pawFR,
  type Stance,
} from "./stance.ts";

// A great stone shoved along: up on its hind legs with both front paws flat against it, its head down between its shoulders and its weight
// behind it, walking them on turn about and straining.
const near = stoneRadius + bodyRadius;

// How much it is at it (0 to 1): walking into a stone it can move, right up against it.
export function shovingNow(state: PlayState): number {
  const stones = state.lair?.stones ?? null;
  if (stones === null || stones.born >= 0 || state.way < 0) return 0;
  if (state.airborne > 0 || state.breathing) return 0;
  const [hx, hz] = headings[state.facing] ?? [0, 0];
  let most = 0;
  stones.at.forEach((stone, k) => {
    const [dx, dz] = [stone.x - state.x, stone.z - state.z];
    const far = Math.hypot(dx, dz);
    if (far === 0 || has(stones.set, k)) return;
    const ahead = (dx * hx + dz * hz) / far / 1000;
    most = Math.max(
      most,
      ease((ahead - 0.45) / 0.35) * (1 - ease((far - near - 40) / 260)),
    );
  });
  return most;
}

export function shoved(stance: Stance, much: number, time: number): void {
  if (much <= 0) return;
  const step = Math.sin(time * 9);
  const pose = neutral();
  pose.rear = 0.62;
  pose.sink = 0.05;
  pose.shift = 0.02 * step;
  pose.arch = 0.12;
  pose.twist = 0.07 * step;
  pose.neck = -0.16;
  pose.head = -0.36 + 0.03 * Math.abs(step);
  pose.headRoll = 0.05 * step;
  pose.breath = 0.5 * Math.sin(time * 5);
  // Teeth set and eyes screwed up with it.
  pose.jaw = 0.1;
  pose.lids = 0.32;
  pose.ears = -0.55;
  pose.tailLift = 0.35;
  pose.tailSwing = -0.25 * step;
  pose.wings = 0.1;
  for (const [index, side] of [
    [pawFL, 1],
    [pawFR, -1],
  ] as const) {
    const paw = pose.paws[index];
    if (paw === undefined) continue;
    paw.free = 1;
    paw.x = 0.02;
    paw.y = 0.2 + 0.025 * step * side;
    paw.z = 0.24;
    paw.pitch = -1.15;
  }
  // (Its hind legs keep walking as they were.)
  const { paws } = stance;
  const kept = [paws[2], paws[3]].map((paw) => ({ ...paw }));
  blendInto(stance, pose, much);
  kept.forEach((paw, k) => {
    const now = paws[k + 2];
    if (now !== undefined) Object.assign(now, paw);
  });
}
