import { collapseStart } from "../../rules/escape.ts";
import { eggs, exitLine, rooms, runMiddle } from "../../rules/level.ts";
import { willGo } from "./holes.ts";

const random = (n: number): number => {
  const s = Math.sin(n * 91.7 + 13.1) * 43758.5453;
  return s - Math.floor(s);
};

// Where the heaped rubble lies: rows across the escape's path from the shrine's east wall to the way out, a few stones to a row.
export function rubbleSpots(): readonly (readonly [
  number,
  number,
  number,
  number,
])[] {
  const nest = eggs[2] ?? { x: 0, z: -43_000 };
  const spots: [number, number, number, number][] = [];
  for (let x = collapseStart - 400; x > exitLine; x -= 650) {
    const z =
      x > rooms.fireRun.x1
        ? nest.z +
          ((collapseStart - x) / (collapseStart - rooms.fireRun.x1)) *
            (runMiddle - nest.z)
        : runMiddle;
    for (let k = 0; k < 5; k += 1) {
      const seed = x * 0.001 + k * 7;
      spots.push([
        x + (random(seed) - 0.5) * 500,
        z + (k - 2) * 650 + (random(seed + 3) - 0.5) * 300,
        0.35 + random(seed + 5) * 0.4,
        seed,
      ]);
    }
  }
  return spots.filter(([x, z]) => !willGo(x / 1000, z / 1000));
}
