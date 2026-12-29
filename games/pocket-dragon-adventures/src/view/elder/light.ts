import { Color, Vector3 } from "three";

import type { Glows } from "../fx/glow.ts";
import type { Lamp } from "../lights.ts";
import { rocket } from "../../rules/places.ts";
import { ease } from "../beast/stance.ts";
import { metres } from "../lair/build.ts";
import { neon } from "../world/eggs.ts";
import type { Elder } from "./elder.ts";

// The light about the ancient dragon: lamps that go slowly round it in the eggs' colours, and motes of them going up. (Its fire is in
// `breath.ts`.)
export interface ElderLight {
  // Returns the glows after its own.
  haloed(time: number, glows: Glows, from: number, lamps: Lamp[]): number;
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
  const circling = [0, 1, 3].map((k) => ({
    at: new Vector3(),
    colour: colours[k] ?? white,
    flicker: 0.1,
    power: 26,
    reach: 9,
  }));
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
      // (Not up against the rocket: that would only be a glare.)
      const off = Math.hypot(
        one.at.x - metres(rocket.x),
        one.at.z - metres(rocket.z),
      );
      one.power = 26 * ease((off - 3.4) / 2.6);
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
  return { haloed };
}
