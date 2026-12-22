import { Color, Vector3 } from "three";

import type { Glows } from "../fx/glow.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Lamp } from "../lights.ts";
import { neon } from "../world/eggs.ts";
import type { Elder } from "./elder.ts";

// The light about the ancient dragon: lamps that go slowly round it in the eggs' colours, motes of them going up, and its breath, which is
// all that old light let out at once.
export interface ElderLight {
  // Each returns the glows after its own.
  haloed(time: number, glows: Glows, from: number, lamps: Lamp[]): number;
  breathed(
    much: number,
    time: number,
    glows: Glows,
    from: number,
    fire: Particles,
  ): number;
}

const colours = neon.map(([r, g, b]) => new Color().setRGB(r, g, b, "srgb"));
const white = new Color("#fff6e0");
const chance = (k: number): number => {
  const v = Math.sin(k * 45.1 + 9.7) * 43758.5453;
  return v - Math.floor(v);
};

export function createElderLight(elder: Elder): ElderLight {
  const giantAt = elder.group.position;
  const spot = new Vector3();
  const push = new Vector3();
  const circling = [0, 1, 3].map((k) => ({
    at: new Vector3(),
    colour: colours[k] ?? white,
    flicker: 0.1,
    power: 26,
    reach: 9,
  }));
  const mouth = new Vector3();
  const way = new Vector3();
  const moon = {
    at: new Vector3(),
    colour: new Color("#dfe6ff"),
    flicker: 0,
    power: 46,
    reach: 13,
  };
  // Lights that go round it, and motes of its own colours going up.
  const haloed = (
    time: number,
    glows: Glows,
    from: number,
    lamps: Lamp[],
  ): number => {
    circling.forEach((one, k) => {
      const a = time * 0.5 + (k / circling.length) * Math.PI * 2;
      one.at.set(
        giantAt.x + Math.cos(a) * 5.2,
        3 + 2 * Math.sin(time * 0.6 + k * 2),
        giantAt.z + Math.sin(a) * 5.2,
      );
      lamps.unshift(one);
    });
    // The moon through the open roof, full on its face.
    moon.at.set(giantAt.x + 3.4, 7.6, giantAt.z + 5.2);
    lamps.unshift(moon);
    for (let k = 0; k < 12; k += 1) {
      const a = time * 0.3 + k * 2.4;
      const t = (time * 0.13 + k * 0.31) % 1;
      glows.set(
        from + k,
        spot.set(
          giantAt.x + Math.cos(a) * (2.6 + 1.2 * chance(k)),
          0.5 + t * 7,
          giantAt.z + Math.sin(a) * (2.6 + 1.2 * chance(k)),
        ),
        0.16 + 0.12 * chance(k + 5),
        colours[k % colours.length] ?? white,
        1.3 * Math.sin(t * Math.PI),
        0,
      );
    }
    return from + 12;
  };
  // Its breath, out of its mouth: old light, in every colour, and sparks.
  const breathed = (
    much: number,
    time: number,
    glows: Glows,
    from: number,
    fire: Particles,
  ): number => {
    elder.mouth(mouth, way);
    for (let k = 0; k < 16; k += 1) {
      const t = (time * 1.5 + k / 16) % 1;
      spot
        .copy(mouth)
        .addScaledVector(way, 0.2 + t * 8.5)
        .add(
          push.set(
            Math.sin(k * 2.4 + time * 5) * t * 1.1,
            Math.cos(k * 1.7 + time * 4) * t * 0.9 + 1.2 * t * t,
            Math.cos(k * 2.4 + time * 6) * t * 1.1,
          ),
        );
      glows.set(
        from + k,
        spot,
        0.7 + 3.6 * t,
        colours[k % colours.length] ?? white,
        0.8 * much * (1 - t) ** 1.3,
        1,
      );
    }
    for (let k = 0; k < 3; k += 1)
      fire.emit(
        mouth,
        push
          .copy(way)
          .multiplyScalar(9)
          .add(
            spot.set(
              Math.sin(time * 31 + k) * 2,
              1.5,
              Math.cos(time * 29 + k) * 2,
            ),
          ),
        sprays.cinder,
        0.8 * much,
      );
    return from + 16;
  };
  return { breathed, haloed };
}
