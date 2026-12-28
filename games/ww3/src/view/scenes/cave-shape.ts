import { lumps } from "./rock.ts";

// The shape of the cave: a way in through the rock, and the hall at its end.

export const radius = 48;
// The way in: how wide it is, how high its middle runs, and where it starts and ends (the hall's mouth and the far end).
export const tunnel = { far: 190, mouth: 30, radius: 9, y: 4 } as const;
export const hall = { high: 0.95, z: -10 } as const;

// The floor's height at a point: worn down the middle, heaped at the sides.
export const floorOf = (x: number, z: number): number => {
  const side = Math.min(1, Math.abs(x) / 9);
  return (
    0.1 * lumps(x * 1.4, 3, z * 1.4) +
    (z > tunnel.mouth
      ? side ** 3 * 1.7
      : Math.max(0, Math.hypot(x, z - hall.z) - 34) * 0.16)
  );
};
