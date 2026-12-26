import {
  DirectionalLight,
  HemisphereLight,
  PointLight,
  type Scene,
} from "three";

import { defu } from "../rules/woods/base-map.ts";
import { colour } from "../screen/palette.ts";

// The light of the woods outside the maze: the sky's, the moon's (casting shadows over the part of the woods in view), and the pink
// glow of DeFu's lair, which comes up as Glitchy goes in.
export interface Lights {
  readonly lair: PointLight;
  readonly sky: HemisphereLight;
  readonly sun: DirectionalLight;
}

export function makeLights(scene: Scene): Lights {
  const sky = new HemisphereLight("#a9b8ff", "#2f5a3a", 1.4);
  const sun = new DirectionalLight("#fff0d8", 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0008;
  const reach = sun.shadow.camera;
  reach.left = -13;
  reach.right = 13;
  reach.top = 13;
  reach.bottom = -13;
  reach.near = 1;
  reach.far = 50;
  const lair = new PointLight(colour.pink, 0, 12, 1.4);
  lair.position.set(defu.x + 0.5, 2.6, defu.y + 1.5);
  scene.add(sky, sun, sun.target, lair);
  return { lair, sky, sun };
}
