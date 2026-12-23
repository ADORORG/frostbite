import { rails } from "../../rules/layout.ts";
import { stairAt } from "./stair.ts";

// The ground of the meadow and the grass round the house: rolling ground (flat by the house and all round it, rising to the hill the
// giant snake rests under), the pond's bank and bed, and the stair to the side door. Everything that stands or walks outside asks here
// how high the ground is.
export function rolling(x: number, z: number): number {
  if (z > -0.5) return 0;
  const away = Math.min(1, (-z - 0.5) / 6);
  const hill = 2.4 * Math.exp(-((x * x) / 60 + ((z + 18) * (z + 18)) / 40));
  const roll =
    0.35 * Math.sin(x * 0.21) * Math.cos(z * 0.17) +
    0.25 * Math.sin((x + z) * 0.09);
  return away * (hill + roll + 0.2);
}

const eased = (from: number, to: number, value: number): number => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// How far the ground falls away before the house: nothing beside its walls, most of a metre by the foot of the steps, and nothing again
// where the hill begins.
const fall = (x: number, z: number): number =>
  z > -1.2 || z < -16
    ? 0
    : 0.78 *
      eased(-1.2, -5, z) *
      eased(-16, -11, z) *
      eased(15.5, 11, Math.abs(x));

// The still pond in the meadow (one of the rules' mirrors): where it lies, how far its water reaches either way, and its level. The
// ground is laid level round it for a bank and dips under it, so the water has a shore and whoever walks in wades.
export const pond = {
  deep: 2.1,
  level: rolling(-12, -14) - fall(-12, -14) - 0.03,
  wide: 2.9,
  x: -12,
  z: -14,
} as const;

// The porch: a terrace of stone before the front door, level with the floors of the house, its edge the sweep of its two rails; and the
// steps down from it. The meadow before the house lies lower than the house does, so there is something to step down to.
export const porchHigh = 0.03;
export const steps = {
  deep: 0.44,
  from: -5.8,
  high: 0.15,
  count: 4,
  wide: 2.4,
};
const edge: readonly (readonly [number, number])[] = [
  [-4.6, 0],
  ...rails.flatMap((rail) =>
    rail.map((point): [number, number] => [point.x / 1000, point.z / 1000]),
  ),
  [6.1, 0],
];
export const porchEdge = edge;

export function onPorch(x: number, z: number): boolean {
  if (z > 0 || z < -5.9 || x < -5.4 || x > 6.2) return false;
  let inside = false;
  edge.forEach(([ax, az], index) => {
    const [bx, bz] = edge[(index + 1) % edge.length] ?? [ax, az];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax)
      inside = !inside;
  });
  return inside;
}

// The height of the lawn itself, whatever stands on it: its roll, its fall before the house, and the pond's bank and bed.
export function lawnAt(x: number, z: number): number {
  const ground = rolling(x, z) - fall(x, z);
  const from = Math.hypot((x - pond.x) / pond.wide, (z - pond.z) / pond.deep);
  if (from >= 1.5) return ground;
  const bank = ground + (pond.level + 0.015 - ground) * eased(1.5, 1.05, from);
  return bank - 0.115 * eased(0.78, 0.55, from);
}

export function groundAt(x: number, z: number): number {
  if (onPorch(x, z)) return porchHigh;
  const lawn = lawnAt(x, z);
  if (z <= steps.from + 0.12 && Math.abs(x) < steps.wide + 0.1) {
    const down = Math.floor((steps.from + 0.12 - z) / steps.deep) + 1;
    if (down <= steps.count)
      return Math.max(lawn, porchHigh - down * steps.high);
  }
  return lawn + stairAt(x, z);
}
