import { Color, Vector3 } from "three";

import { type Cue, guideOf } from "../../rules/guide.ts";
import { exitLine, runMiddle } from "../../rules/level.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "./glow.ts";

// The escape's guide on the ground: a trail of glowing chevrons down the Fire Run pointing the way out, a light running along them
// toward the exit; and round the next danger a ring in its cue's colour (cyan to hop, orange to roll, red to get out from under a rock),
// flashing when it is time.
export const cueColours: Readonly<Record<Cue, string>> = {
  dodge: "#ff3a2a",
  hop: "#6ff6ff",
  roll: "#ffa23a",
  run: "#ffd27a",
};

const chevrons = 7;
const spacing = 1.3;
const amber = new Color("#ffc25a");
const colour = new Color();
const spot = new Vector3();

// Writes the guide's glows into its pool; returns how many it wrote.
export function drawGuide(
  state: PlayState,
  time: number,
  glows: Glows,
): number {
  const guide = guideOf(state);
  if (guide === null) return 0;
  let count = 0;
  const put = (size: number, tint: Color, strength: number): void => {
    glows.set(count, spot, size, tint, strength, 0);
    count += 1;
  };
  const x0 = state.x / 1000;
  const z0 = state.z / 1000;
  for (let i = 1; i <= chevrons; i += 1) {
    const x = x0 - i * spacing;
    if (x < exitLine / 1000) break;
    const z = z0 + (runMiddle / 1000 - z0) * Math.min(1, i / 3);
    const pulse = 0.5 + 0.5 * Math.sin(time * 6 - i * 0.9);
    for (let k = -2; k <= 2; k += 1) {
      spot.set(x + Math.abs(k) * 0.16, 0.04, z + k * 0.16);
      put(0.16, amber, 0.25 + 0.55 * pulse);
    }
  }
  if (guide.cue !== "run") {
    colour.set(cueColours[guide.cue]);
    const flash = guide.now ? 0.5 + 0.5 * Math.sin(time * 18) : 0.35;
    for (let k = 0; k < 14; k += 1) {
      const a = (k / 14) * Math.PI * 2 + time * 1.5;
      spot.set(
        guide.x / 1000 + Math.cos(a) * 0.8,
        0.06,
        guide.z / 1000 + Math.sin(a) * 0.8,
      );
      put(0.18, colour, 0.4 + 1.1 * flash);
    }
  }
  return count;
}
