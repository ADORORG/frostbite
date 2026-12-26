import { Vector3 } from "three";

import { sprays } from "../fx/particles.ts";
import type { LairDraw } from "../lair/lair.ts";
import type { Rocket } from "../lair/rocket.ts";
import {
  between,
  type GlitchyAt,
  lostAt,
  lostBeats as b,
  rocketAt,
} from "./beats.ts";
import { cyan, embers, filmLamp, warm, white } from "./light.ts";

// Outside: the rocket going away into the sun, burning from its nose back; the light where it goes in, growing; Glitchy getting out, and what
// trails off it; and the blast going by. Gives the glows after its own, and how hard the camera shakes.
const way = new Vector3();
const push = new Vector3();
const spot = new Vector3();
const upright = new Vector3(0, 1, 0);
const spark = filmLamp(cyan);
const heat = filmLamp(warm);

export function dive(
  { fire, glows, lamps, time }: LairDraw,
  s: number,
  rocket: Rocket,
  now: GlitchyAt,
  from: number,
): { readonly glows: number; readonly shake: number } {
  let glow = from;
  const t = Math.max(0, s - b.outside);
  if (s < b.dives) {
    rocketAt(
      0.05 * t + 0.95 * (t / (b.dives - b.outside)) ** 2.4,
      rocket.group.position,
      way,
    );
    rocket.group.quaternion.setFromUnitVectors(upright, way);
    rocket.group.scale.setScalar(0.42);
    rocket.group.updateMatrixWorld(true);
    glow = rocket.update(
      time,
      { cracked: false, full: 1, hot: 0, shield: 0, thrust: 0.8 },
      glows,
      glow,
      fire,
    );
    // It burns as it goes in: from its nose back.
    const burns = between(s, b.outside + 0.8, b.dives);
    for (let k = 0; k < 16; k += 1) {
      const up = 29 - 26 * burns * ((time * 1.7 + k * 0.137) % 1);
      spot.set(Math.sin(k * 2.4) * 2.4, up, Math.cos(k * 2.9) * 2.4);
      rocket.group.localToWorld(spot);
      glows.set(glow, spot, 2.6 * burns, embers, 0.85 * burns, 1);
      glow += 1;
    }
  }
  // Where it goes in: a light that grows, and grows.
  const flare = between(s, b.dives - 0.5, b.dives + 0.7);
  if (flare > 0 && s < b.drifts + 1) {
    const left = 1 - between(s, b.blast, b.drifts + 1);
    spot.set(27.4, 17.5, -140).add(lostAt);
    glows.set(glow, spot, 30 + 90 * flare, warm, 0.9 * flare * left, 0);
    glows.set(glow + 1, spot, 14 + 40 * flare, white, flare * left, 0);
    glow += 2;
  }
  const shake =
    0.03 * Math.exp(-Math.abs(s - b.dives - 0.2) * 2) +
    0.16 * Math.exp(-Math.abs(s - b.blast) * 5);
  // Where it broke out, and what trails off it.
  if (s > b.bursts - 0.1 && s < b.flies)
    for (let k = 0; k < 3; k += 1)
      fire.emit(
        spot.copy(now.at).setY(now.at.y + 0.4),
        push.set(
          Math.sin(time * 71 + k * 2) * 1.6,
          Math.cos(time * 63 + k) * 1.6,
          -2.5,
        ),
        k === 0 ? sprays.ember : sprays.pixel,
        0.3,
      );
  // The blast, going by.
  if (s > b.blast - 0.25 && s < b.blast + 0.7)
    for (let k = 0; k < 7; k += 1)
      fire.emit(
        spot.set(
          now.at.x + Math.sin(time * 91 + k * 2.1) * 2.6,
          now.at.y + 0.4 + Math.cos(time * 83 + k * 1.3) * 1.8,
          now.at.z - 2.5,
        ),
        push.set(0, 0, 13),
        k % 3 === 0 ? sprays.pixel : sprays.ember,
        0.5,
      );
  const drifting = between(s, b.drifts, b.drifts + 1.5);
  heat.at.copy(now.at).setY(now.at.y + 0.9);
  heat.at.z += 1.8;
  heat.power = 3.2 - 1.7 * drifting;
  spark.at.copy(now.at);
  spark.at.x -= 1.1;
  spark.at.z += 0.5;
  spark.power = 1.2 + 4 * now.glitch;
  lamps.unshift(heat, spark);
  return { glows: glow, shake };
}
