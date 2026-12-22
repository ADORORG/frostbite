import { Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";

import { ease } from "../beast/stance.ts";
import baked from "../world/data/char.json" with { type: "json" };
import { pictured } from "../world/stone.ts";
import { filmOf } from "./glow.ts";
import { scorchFragment, scorchVertex } from "./scorch-shader.ts";

// The lens burnt by the dragon's breath: flames wash over it, it chars from where they hit, and once they stop it goes on glowing in its
// cracks; then the char burns away from the middle out, its edge alight, leaving soot round the rim, cinders and smoke that fade.
export interface Scorch {
  readonly mesh: Mesh;
  // `burning`: whether the flames are on it now, hitting it at `hit` (-1 to 1 each way). `hurry` clears it at once (it is in the way).
  update(
    burning: boolean,
    hit: Vector2,
    aspect: number,
    dt: number,
    hurry: boolean,
  ): void;
  // How burnt it is (0 clean to 1).
  burnt(): number;
}

// How long the glass takes to char all over, how long it stays so, and how long until it is clean again (seconds after the flames stop).
const charSeconds = 1.25;
const holds = 0.55;
export const cleanSeconds = 4.4;

export function createScorch(): Scorch {
  const uniforms = {
    aspect: { value: 1 },
    burnt: { value: 0 },
    charred: { value: pictured(baked.char, false, true) },
    cleared: { value: 0 },
    film: { value: filmOf("fire") },
    fire: { value: 0 },
    haze: { value: 0 },
    heat: { value: 0 },
    hit: { value: new Vector2() },
    left: { value: 1 },
    seconds: { value: 0 },
  };
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      fragmentShader: scorchFragment,
      premultipliedAlpha: true,
      transparent: true,
      uniforms,
      vertexShader: scorchVertex,
    }),
  );
  mesh.name = "scorch";
  mesh.frustumCulled = false;
  mesh.renderOrder = 61;
  mesh.visible = false;
  // How much of it has burnt, and seconds since the flames left it.
  let grown = 0;
  let since = cleanSeconds;
  return {
    burnt: () => (mesh.visible ? grown : 0),
    mesh,
    update(burning, hit, aspect, dt, hurry) {
      uniforms.aspect.value = aspect;
      uniforms.seconds.value += dt;
      uniforms.fire.value +=
        ((burning ? 1 : 0) - uniforms.fire.value) *
        (1 - Math.exp(-(burning ? 9 : 7) * dt));
      if (burning) {
        if (since > 0) {
          if (since >= cleanSeconds) grown = 0;
          uniforms.hit.value.copy(hit);
        }
        since = 0;
        uniforms.hit.value.lerp(hit, 1 - Math.exp(-6 * dt));
        grown = Math.min(1, grown + dt / charSeconds);
      } else since = Math.min(cleanSeconds, since + dt * (hurry ? 5 : 1));
      mesh.visible = burning || since < cleanSeconds;
      if (!mesh.visible) return;
      const clearing = (since - holds) / (cleanSeconds - holds);
      uniforms.burnt.value = 1.35 * ease(grown);
      // It lets go of the middle quickly, and of the edges slowly.
      uniforms.cleared.value =
        clearing <= 0 ? 0 : 1.3 * clearing ** 0.62 * ease(clearing / 0.12);
      uniforms.heat.value = grown * Math.exp(-since * 0.62);
      uniforms.haze.value =
        0.85 * ease(since / 0.4) * (1 - ease((since - 1.6) / 2.4)) * grown;
      uniforms.left.value = 1 - ease((clearing - 0.72) / 0.28);
    },
  };
}
