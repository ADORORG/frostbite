import { Color, Vector3 } from "three";

import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { OpeningSet } from "./set.ts";

// The opening's fire, drawn as glows: the flames on the trees flickering, a wall of fire sweeping down the path behind the action, burning
// branches dropping through the second shot, and motes of light swirling into the portal; with embers streaming off the flames and smoke
// rolling up. `base` is where the set stands in the world.
const flameColour = new Color("#ff8a2a");
const haloColour = new Color("#ff5a14");
const wallColour = new Color("#ffb04a");
const portalColour = new Color("#7ff4ff");
const spot = new Vector3();
const push = new Vector3();

export function drawBlaze(
  set: OpeningSet,
  base: Vector3,
  t: number,
  wallZ: number,
  fury: number,
  glows: Glows,
  fire: Particles,
  dust: Particles,
): number {
  let count = 0;
  const put = (
    at: Vector3,
    size: number,
    colour: Color,
    power: number,
    kind: 0 | 1,
  ): void => {
    glows.set(count, push.copy(at).add(base), size, colour, power, kind);
    count += 1;
  };
  set.flames.forEach((flame, i) => {
    const flicker = 0.8 + 0.2 * Math.sin(t * 7 + i * 1.3);
    put(
      flame.at,
      flame.size * (1.5 + fury * 0.5) * flicker,
      flameColour,
      0.8,
      1,
    );
    if (i % 3 === 0) put(flame.at, flame.size * 2.4, haloColour, 0.16, 0);
  });
  for (let k = 0; k < 19; k += 1) {
    const x = -7.2 + k * 0.8 + Math.sin(k * 7.1) * 0.3;
    const tall = 1.3 + 0.9 * (0.5 + 0.5 * Math.sin(t * 4.3 + k * 1.7));
    const across = wallZ + Math.sin(k * 2.3) * 0.7;
    put(spot.set(x, tall * 0.42, across), tall, wallColour, 0.85, 1);
    if (k % 3 === 0) put(spot.set(x, 1, across), 3, haloColour, 0.18, 0);
  }
  // Burning branches dropping through the blaze.
  for (let k = 0; k < Math.round(6 * fury); k += 1) {
    const fall = (t * 0.9 + k * 0.37) % 1;
    put(
      spot.set(Math.sin(k * 3.1) * 2.2, 4.5 - fall * 4.4, -4 + ((k * 1.9) % 6)),
      0.35,
      flameColour,
      1,
      1,
    );
  }
  for (let k = 0; k < 22; k += 1) {
    const a = t * 1.8 + (k / 22) * Math.PI * 2;
    const r = 1.9 - ((t * 0.6 + k * 0.37) % 1) * 1.5;
    spot.set(
      set.portal.x + Math.cos(a) * r,
      set.portal.y + Math.sin(a) * r,
      set.portal.z - 0.05,
    );
    put(spot, 0.12, portalColour, 1.1, 0);
  }
  for (let k = 0; k < 3 + Math.round(4 * fury); k += 1) {
    const flame = set.flames[(Math.floor(t * 60) * 5 + k) % set.flames.length];
    if (flame === undefined) continue;
    push.set(
      Math.sin(t * 9 + k) * 0.6,
      1.4 + k * 0.2,
      Math.cos(t * 7 + k) * 0.6,
    );
    fire.emit(spot.copy(flame.at).add(base), push, sprays.ember, 0.3);
  }
  push.set(Math.sin(t * 3) * 0.8, 2.2, 1.2);
  fire.emit(
    spot.set(Math.sin(t * 40) * 5, 0.6, wallZ).add(base),
    push,
    sprays.ember,
    0.6,
  );
  if (Math.floor(t * 30) % 2 === 0) {
    const flame = set.flames[Math.floor(t * 30) % set.flames.length];
    if (flame !== undefined)
      dust.emit(
        spot.copy(flame.at).add(base),
        push.set(0, 0.7, 0),
        sprays.smoke,
        0.5,
      );
  }
  return count;
}
