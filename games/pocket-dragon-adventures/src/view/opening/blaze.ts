import { Color, Vector3 } from "three";

import { type Particles, sprays } from "../fx/particles.ts";
import { flameColour, haloColour, type Painter } from "./painter.ts";
import { type OpeningSet, portalColour } from "./set.ts";

// The opening's fire, drawn as glows: the flames on the trees flickering, a wall of fire sweeping down the path behind the action, burning
// leaves falling through the air, and motes of light swirling into the portal; with embers streaming off the flames and smoke rolling up.
// `base` is where the set stands in the world.
const wallColour = new Color("#ffb04a");
const spot = new Vector3();
const push = new Vector3();

export function drawBlaze(
  set: OpeningSet,
  painter: Painter,
  base: Vector3,
  t: number,
  wallZ: number,
  fury: number,
  fire: Particles,
  dust: Particles,
): void {
  const { put } = painter;
  set.flames.forEach((flame, i) => {
    // Each flame leaps and gutters in its own time, standing on its foot.
    const leap =
      0.72 +
      0.2 * Math.sin(t * 6.3 + i * 1.3) +
      0.16 * Math.sin(t * 11 + i * 2.9);
    const size = flame.size * (1.25 + fury * 0.45) * leap;
    put(
      spot.copy(flame.at).setY(flame.at.y + size * 0.46),
      size,
      flameColour,
      0.85,
      1,
    );
  });
  for (let k = 0; k < 30; k += 1) {
    const x = -8.7 + k * 0.6 + Math.sin(k * 7.1) * 0.3;
    const tall =
      1.2 +
      0.8 * (0.5 + 0.5 * Math.sin(t * 4.3 + k * 1.7)) +
      0.7 * (0.5 + 0.5 * Math.sin(k * 5.3));
    const across = wallZ + Math.sin(k * 2.3) * 0.8;
    put(spot.set(x, tall * 0.47, across), tall, wallColour, 0.75, 1);
    if (k % 5 === 0) put(spot.set(x, 0.9, across), 3.4, haloColour, 0.1, 0);
  }
  // Burning leaves tumbling down through the air.
  for (let k = 0; k < 16; k += 1) {
    const fall = (t * (0.16 + (k % 4) * 0.03) + k * 0.37) % 1;
    put(
      spot.set(
        Math.sin(k * 3.1) * 2.6 + 0.35 * Math.sin(t * 2.2 + k),
        4.6 - fall * 4.6,
        wallZ + 2.6 + ((k * 1.9) % 8) + 0.3 * Math.cos(t * 1.7 + k),
      ),
      0.05 + 0.02 * Math.sin(t * 9 + k),
      flameColour,
      1.6,
      0,
    );
  }
  for (let k = 0; k < (set.gate.visible ? 22 : 0); k += 1) {
    const a = t * 1.8 + (k / 22) * Math.PI * 2;
    const r = 1.9 - ((t * 0.6 + k * 0.37) % 1) * 1.5;
    spot.set(
      set.portal.x + Math.cos(a) * r,
      set.portal.y + Math.sin(a) * r,
      set.portal.z - 0.05,
    );
    put(spot, 0.06, portalColour, 1.1, 0);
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
}
