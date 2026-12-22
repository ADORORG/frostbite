import { Color, Vector3 } from "three";

import { type Cue, guideOf } from "../../rules/guide.ts";
import { bladeZ, jetPhase, laserPhase } from "../../rules/hazards.ts";
import {
  blades,
  exitLine,
  jets,
  rooms,
  runMiddle,
  traps,
} from "../../rules/level.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "./glow.ts";
import { overGround } from "../world/relief.ts";

// The escape's guide on the ground: a trail of glowing chevrons down the Fire Run pointing the way out, a light running along them
// toward the exit; and round the next danger a ring in its cue's colour (cyan to hop, violet to fly, orange to roll, red to get out from under a rock),
// flashing when it is time.
export const cueColours: Readonly<Record<Cue, string>> = {
  blast: "#ff2f7e",
  dodge: "#ff3a2a",
  fly: "#b48cff",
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
      spot.set(x + Math.abs(k) * 0.16, overGround, z + k * 0.16);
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
        overGround,
        guide.z / 1000 + Math.sin(a) * 0.8,
      );
      put(0.18, colour, 0.4 + 1.1 * flash);
    }
  }
  return count;
}

const danger = new Color("#ff3a2a");
const near = (state: PlayState, x: number, z: number): boolean =>
  Math.hypot(x - state.x, z - state.z) < 16_000;

// In dragon vision, every danger near the dragon glows: a red ring round each live laser rune, burning or sparking jet, swinging blade
// (where its edge is now) and rock coming down (tighter as it nears). Writes from `from`; returns how many it wrote.
export function drawDangers(
  state: PlayState,
  time: number,
  glows: Glows,
  from: number,
): number {
  if (state.vision <= 0) return 0;
  let count = from;
  const ring = (x: number, z: number, radius: number, strength: number) => {
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * Math.PI * 2 + time * 2;
      spot.set(
        x / 1000 + Math.cos(a) * radius,
        overGround,
        z / 1000 + Math.sin(a) * radius,
      );
      if (count < glows.size) glows.set(count, spot, 0.14, danger, strength, 0);
      count += 1;
    }
  };
  const pulse = 0.7 + 0.3 * Math.sin(time * 9);
  if (state.phase === "explore")
    traps.forEach((x, index) => {
      if (has(state.dark, index) || !near(state, x, rooms.gallery.z0)) return;
      const phase = laserPhase(index, state.world);
      if (phase !== "resting")
        ring(x, (rooms.gallery.z0 + rooms.gallery.z1) / 2, 0.7, pulse);
    });
  if (state.phase !== "escape") return count - from;
  jets.forEach((x, index) => {
    if (!near(state, x, runMiddle)) return;
    const phase = jetPhase(index, state.world);
    if (phase !== "resting")
      ring(x, runMiddle, 0.75, phase === "burning" ? 1.4 : 0.6);
  });
  blades.forEach((x, index) => {
    if (near(state, x, runMiddle))
      ring(x, bladeZ(index, state.world), 0.5, pulse);
  });
  for (const rock of state.rocks)
    if (rock.lands > state.world)
      ring(rock.x, rock.z, 0.3 + 0.03 * (rock.lands - state.world), 1.2);
  return count - from;
}
