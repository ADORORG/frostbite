import {
  AmbientLight,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  type Scene,
  SpotLight,
  Vector3,
} from "three";

import type { Daylight } from "./daylight.ts";
import type { Quality } from "./quality.ts";

// The light everything stands in. On the show's own stages: a sky of violet over a warm floor, a warm key that casts the shadows over all
// three rings, a violet rim, a cool teal fill, and a spot on the main ring. Out on the island: the sun or the moon, by the hour, casting
// shadows round wherever the player is, the sky's own light over it, and the air thickening toward the horizon.

export interface Lights {
  stage(): void;
  // Down in the dark, where only fire and one shaft of day light anything.
  // How light the cave is (1): the credits play in the dark of it.
  cave(dim?: number): void;
  outdoors(day: Daylight, at: Vector3): void;
}

const aside = new Vector3(4, 6, -9);
const stageReach = 9;
const townReach = 27;

export function addLights(scene: Scene, quality: Quality): Lights {
  const sky = new HemisphereLight();
  const all = new AmbientLight("#4a3a6a", 0.4);
  const key = new DirectionalLight();
  key.castShadow = quality.shadows > 0;
  key.shadow.mapSize.setScalar(Math.max(512, quality.shadows));
  key.shadow.bias = -0.0008;
  const rim = new DirectionalLight("#c9a8ff", 1.4);
  const fill = new DirectionalLight("#7ff0e0", 0.55);
  const spot = new SpotLight("#fff0d0", 9, 26, 0.6, 0.7, 1.4);
  spot.position.set(0, 10, -1);
  spot.target.position.set(0, 0, -3);
  scene.add(sky, all, key, key.target, rim, fill, spot, spot.target);
  const dark = new Color("#120822");
  const haze = new FogExp2("#1a0b2e", 0.012);
  const air = new FogExp2("#ffc18a", 0.0015);
  const reach = (far: number): void => {
    const { camera } = key.shadow;
    if (camera.right === far) return;
    camera.left = -far;
    camera.bottom = -far;
    camera.right = far;
    camera.top = far;
    camera.far = far * 5;
    key.shadow.normalBias = far > stageReach ? 0.04 : 0;
    camera.updateProjectionMatrix();
  };
  const deep = new Color("#070504");
  const smoke = new FogExp2("#120c08", 0.009);
  const lights: Lights = {
    cave(dim = 1) {
      scene.background = deep;
      scene.fog = smoke;
      scene.environmentIntensity = 0.05;
      sky.color.set("#5a6a90");
      sky.groundColor.set("#2a1a10");
      sky.intensity = 0.32 * dim;
      all.intensity = 0.05 * dim;
      reach(townReach);
      key.target.position.set(0, 6, -8);
      key.position.set(9, 60, 22);
      key.color.set("#b8ccff");
      key.intensity = 0.75 * dim;
      rim.position.set(4, 6, -9);
      rim.target.position.set(0, 0, 0);
      rim.target.updateMatrixWorld();
      rim.intensity = 0.12;
      fill.intensity = 0;
      spot.visible = false;
    },
    outdoors(day, at) {
      scene.background = day.fog;
      air.color.copy(day.fog);
      scene.fog = air;
      scene.environmentIntensity =
        0.12 + 0.2 * day.fill * (1 - day.night * 0.6);
      sky.color
        .copy(day.high)
        .lerp(day.low, 0.5)
        .lerp(new Color("#ffffff"), 0.25);
      sky.groundColor.copy(day.ground);
      sky.intensity = day.fill * 1.2;
      all.intensity = 0.12 + 0.3 * day.night;
      reach(townReach);
      // In whole steps of the shadow's own grain, so its edges never swim as the player walks.
      const grain = (townReach * 2) / key.shadow.mapSize.x;
      const snap = (value: number): number =>
        Math.round(value / (grain * 8)) * grain * 8;
      key.target.position.set(snap(at.x), snap(at.y), snap(at.z));
      key.position
        .copy(key.target.position)
        .addScaledVector(day.from, townReach * 2.4);
      key.color.copy(day.light);
      key.intensity = day.strength * 1.18;
      // A little light from behind and beside, so faces read at any hour.
      rim.position.copy(at).add(aside);
      rim.target.position.copy(at);
      rim.target.updateMatrixWorld();
      rim.intensity = 0.25 + 0.75 * day.night;
      fill.intensity = 0.1 + 0.25 * day.night;
      spot.visible = false;
    },
    stage() {
      scene.background = dark;
      scene.fog = haze;
      scene.environmentIntensity = 0.35;
      sky.color.set("#b9a6ff");
      sky.groundColor.set("#3a1a28");
      sky.intensity = 1.15;
      all.intensity = 0.4;
      reach(stageReach);
      key.target.position.set(0, 0, 0);
      key.position.set(-5, 11, 7);
      key.color.set("#ffe3b0");
      key.intensity = 2.2;
      rim.position.set(4, 6, -9);
      rim.target.position.set(0, 0, 0);
      rim.target.updateMatrixWorld();
      rim.intensity = 1.4;
      fill.position.set(8, 3, 2);
      fill.intensity = 0.55;
      spot.visible = true;
    },
  };
  lights.stage();
  return lights;
}
