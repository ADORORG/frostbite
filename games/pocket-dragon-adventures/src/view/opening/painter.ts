import { Color, Vector3 } from "three";

import type { Glows } from "../fx/glow.ts";

// Writes the opening's flames and glows into the glow pool, one after another, at places given in the set's own frame.
export interface Painter {
  put(
    at: Vector3,
    size: number,
    colour: Color,
    power: number,
    kind: 0 | 1,
  ): void;
  count(): number;
}

export const flameColour = new Color("#ff8a2a");
export const haloColour = new Color("#ff5a14");
export const hotColour = new Color("#ffd08a");

const spot = new Vector3();

export function createPainter(glows: Glows, base: Vector3): Painter {
  let count = 0;
  return {
    count: () => count,
    put(at, size, colour, power, kind) {
      if (count >= glows.size) return;
      // A wide glow keeps clear of the ground, which would cut it off flat.
      spot.copy(at);
      if (kind === 0 && size > 0.8) spot.y = Math.max(spot.y, size * 0.36);
      glows.set(count, spot.add(base), size, colour, power, kind);
      count += 1;
    },
  };
}
