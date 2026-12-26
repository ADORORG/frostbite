import type { PlayState } from "./rules/types.ts";
import { roomAt } from "./rules/world.ts";

// What the floor is underfoot, for the footsteps the page plays and the splashes and kicked pebbles the view draws: stone in the halls,
// water in the puddles, moss in the overgrown crypt, gravel in the Fire Run and the nooks, and grass outside. It changes nothing in the
// run: only how it sounds and looks.
export type Ground = "stone" | "water" | "moss" | "gravel" | "grass";

// The puddles: where (millimetres) and how wide (radius, millimetres).
export const puddles: readonly {
  readonly x: number;
  readonly z: number;
  readonly r: number;
}[] = [
  { r: 700, x: 1_800, z: 3_000 },
  { r: 600, x: -1_200, z: -6_000 },
  { r: 550, x: 300, z: -11_000 },
  { r: 800, x: -2_200, z: -18_200 },
  { r: 650, x: 3_000, z: -21_600 },
  { r: 750, x: -15_000, z: -19_600 },
  { r: 600, x: -24_000, z: -20_800 },
  { r: 700, x: -36_000, z: -18_000 },
  { r: 600, x: 11_000, z: -20_000 },
  { r: 900, x: 18_000, z: -20_000 },
  { r: 700, x: 25_000, z: -14_000 },
  { r: 650, x: 20_000, z: -25_800 },
  { r: 650, x: 33_000, z: -19_000 },
  { r: 800, x: -3_000, z: -37_000 },
  { r: 1_100, x: -70_000, z: -35_000 },
  { r: 1_000, x: -75_000, z: -45_000 },
];

export function groundAt(x: number, z: number): Ground {
  if (puddles.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < p.r * p.r))
    return "water";
  switch (roomAt({ x, z })) {
    case "outside":
      return "grass";
    case "crypt":
    case "cryptHall":
    case "cryptNorth":
    case "cryptSouth":
      return "moss";
    case "fireRun":
    case "beamNook":
    case "cryptNook":
    case "shrineNook":
      return "gravel";
    default:
      return "stone";
  }
}

// Whether a foot came down between two states: the dragon moved, on the ground (not hopping, rolling or leaping), and crossed a stride
// (every six ticks running, every nine walking).
export function stepped(before: PlayState, after: PlayState): boolean {
  if (after.x === before.x && after.z === before.z) return false;
  if (after.airborne > 0 || after.rolling > 0 || after.phase === "hatching")
    return false;
  const stride = after.running ? 6 : 9;
  return Math.floor(after.tick / stride) > Math.floor(before.tick / stride);
}
