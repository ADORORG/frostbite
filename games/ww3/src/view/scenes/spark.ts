import {
  AdditiveBlending,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PointLight,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
} from "three";

import { createAir } from "../air.ts";
import { paintedTexture } from "../canvas.ts";

import type { Way } from "./gate-path.ts";

// The magical spark that leads the way to the Fate Gate: a white-hot core in a soft cyan halo, a few sparkles circling it, a trail of
// fading light behind it along its way, and a light of its own that washes the rock and crystals it passes. Waiting at the doors it
// bobs with its trail drawn in; coming down to open into the hologram it swells and fades out into it.

const light = (colour: string, opacity: number): MeshBasicMaterial =>
  new MeshBasicMaterial({
    blending: AdditiveBlending,
    color: colour,
    depthWrite: false,
    fog: false,
    opacity,
    transparent: true,
  });

// Where the spark is: `u` along a way (0 to 1); how big it has swelled (1 as it flies); how long its trail is (0 to 1); and how far it
// has faded into the hologram (0 to 1).
export interface SparkMoment {
  readonly way: Way;
  readonly u: number;
  readonly swell: number;
  readonly tail: number;
  readonly fade: number;
  // How much light it gives what is by it (1 as it flies).
  readonly glow?: number;
}

export interface Spark {
  readonly group: Group;
  // Its light, which goes in the scene by itself and stays there: a light that came and went would have every surface made ready again.
  readonly light: PointLight;
  // Shows the spark where it is now, or nothing.
  update(now: SparkMoment | null, time: number): void;
}

export function createSpark(): Spark {
  const group = new Group();
  const core = new Mesh(new SphereGeometry(0.22, 16, 12), light("#ffffff", 1));
  // The halo: a soft round glow that always faces the camera, brightest in the middle and fading to nothing at its edge.
  const halo = new Sprite(
    new SpriteMaterial({
      blending: AdditiveBlending,
      color: "#9ff6ff",
      depthWrite: false,
      fog: false,
      map: paintedTexture(64, 64, (ink, width, height) => {
        const fade = ink.createRadialGradient(
          width / 2,
          height / 2,
          0,
          width / 2,
          height / 2,
          width / 2,
        );
        fade.addColorStop(0, "rgba(255, 255, 255, 1)");
        fade.addColorStop(0.1, "rgba(200, 250, 255, 0.55)");
        fade.addColorStop(0.28, "rgba(160, 246, 255, 0.14)");
        fade.addColorStop(0.6, "rgba(160, 246, 255, 0.025)");
        fade.addColorStop(1, "rgba(160, 246, 255, 0)");
        ink.fillStyle = fade;
        ink.fillRect(0, 0, width, height);
      }),
      transparent: true,
    }),
  );
  const glow = new PointLight("#9ff6ff", 30, 26, 1.6);
  const dot = new SphereGeometry(0.05, 12, 8);
  const sparkles = new InstancedMesh(dot, light("#e8ffff", 0.9), 6);
  const trail = createAir(420, true);
  let then = -1;
  group.add(core, halo, sparkles, trail.points);
  const place = new Object3D();
  return {
    group,
    light: glow,
    update(now, time) {
      group.visible = now !== null && now.fade < 1;
      glow.intensity = 0;
      if (now === null || !group.visible) return;
      const { fade, swell, tail, u, way } = now;
      const at = way.at(u);
      at.y += Math.sin(time * 2.2) * 0.18 * (1 - tail);
      const shown = 1 - fade;
      core.position.copy(at);
      core.scale.setScalar(swell);
      core.material.opacity = shown;
      halo.position.copy(at);
      halo.scale.setScalar((2.4 + Math.sin(time * 9) * 0.25) * swell);
      halo.material.opacity = shown;
      glow.position.copy(at);
      glow.intensity = 30 * shown * swell * (now.glow ?? 1);
      for (let n = 0; n < 6; n += 1) {
        const turn = time * 4 + (n / 6) * Math.PI * 2;
        place.position.set(
          at.x + Math.cos(turn) * 0.6 * swell,
          at.y + Math.sin(turn * 1.3 + n) * 0.4 * swell,
          at.z + Math.sin(turn) * 0.6 * swell,
        );
        place.scale.setScalar(shown * Math.min(1, swell + 0.3));
        place.updateMatrix();
        sparkles.setMatrixAt(n, place.matrix);
      }
      sparkles.instanceMatrix.needsUpdate = true;
      // What it leaves hanging behind it, thickest just after it has gone by.
      const dt = then < 0 ? 0 : Math.max(0, Math.min(0.1, time - then));
      then = time;
      const many = Math.round(dt * 130 * tail * shown);
      for (let n = 0; n < many; n += 1) {
        const back = way.at(u - (n / Math.max(1, many)) * way.step * 2);
        trail.puff(
          "mote",
          [back.x, back.y, back.z],
          [0, 0.25, 0],
          1,
          0.35,
          n % 3 === 0 ? "#ffffff" : "#9ff6ff",
        );
      }
      trail.update(dt * 3);
    },
  };
}
