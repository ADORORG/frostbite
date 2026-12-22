import {
  AdditiveBlending,
  Group,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import type { PlayState } from "../rules/types.ts";
import { hatchTimes } from "./hatch-times.ts";
import { eggMaterial, eggShape, neon } from "./world/eggs.ts";

// The eggs the dragon has found ride with it in a shimmering bubble that floats at its shoulder: a soap-film sphere, bright and rainbow at
// its rim and clear in the middle, with the eggs turning slowly inside. At the incubator they float up out of it and are beamed into the pod, and it pops.
const vertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragment = /* glsl */ `
  uniform float time;
  uniform float fade;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
    float film = rim * 6.0 + time * 0.6 + vNormal.y * 2.0;
    vec3 colour = 0.5 + 0.5 * cos(film + vec3(0.0, 2.1, 4.2));
    float a = (pow(rim, 2.5) * 0.9 + 0.04) * fade;
    gl_FragColor = vec4(colour * a, 1.0);
  }
`;

export interface Bubble {
  readonly group: Group;
  update(
    state: PlayState,
    hero: Vector3,
    yaw: number,
    dt: number,
    time: number,
  ): void;
}

// The order the eggs are found in the Depths, and their colours: violet in the west chamber, cyan in the sanctum, and the heart egg.
export const eggColours = [neon[3], neon[1], neon[0]] as const;

export function createBubble(eggSize: number): Bubble {
  const group = new Group();
  group.name = "bubble";
  const uniforms = { fade: { value: 1 }, time: { value: 0 } };
  const material = new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fragmentShader: fragment,
    transparent: true,
    uniforms,
    vertexShader: vertex,
  });
  const film = new Mesh(new SphereGeometry(0.27, 32, 20), material);
  film.renderOrder = 11;
  group.add(film);
  const shape = eggShape(20).translate(0, -0.5, 0);
  const inside = eggColours.map((colour, index) => {
    const egg = new Mesh(
      shape,
      eggMaterial(colour ?? [1, 1, 1], index + 31, eggSize),
    );
    egg.scale.setScalar(0.16);
    group.add(egg);
    return egg;
  });
  const at = new Vector3();
  const want = new Vector3();
  let started = false;
  let landing = 0;
  return {
    group,
    update(state, hero, yaw, dt, time) {
      const carried = inside.filter(
        (_, index) => (state.eggs & (1 << index)) !== 0,
      ).length;
      const placed = state.phase === "hatching" || state.bornTick >= 0;
      // Its eggs beamed out of it one after another, it is left empty, and pops.
      landing = placed ? Math.min(1, landing + dt / 1.9) : 0;
      group.visible = carried > 0 && landing < 1;
      if (!group.visible) return;
      // At the dragon's left shoulder, a little behind, bobbing; or floating down onto the incubator's pad.
      const side = yaw - Math.PI * 0.74;
      want.set(
        hero.x + Math.sin(side) * 0.8,
        1.35 + Math.sin(time * 1.7) * 0.06,
        hero.z - Math.cos(side) * 0.8,
      );
      if (!started) at.copy(want);
      started = true;
      at.lerp(want, 1 - Math.exp(-6 * dt));
      group.position.copy(at);
      const popped = Math.max(0, (landing - 0.8) / 0.2);
      group.scale.setScalar(1 + popped * 0.7);
      uniforms.time.value = time;
      uniforms.fade.value = 1 - popped;
      let shown = 0;
      inside.forEach((egg, index) => {
        egg.visible =
          (state.eggs & (1 << index)) !== 0 &&
          landing * 1.9 <= index * hatchTimes.apart;
        if (!egg.visible) return;
        const turn = time * 0.5 + (shown * Math.PI * 2) / Math.max(1, carried);
        const spread = carried === 1 ? 0 : 0.095;
        egg.position.set(
          Math.cos(turn) * spread,
          Math.sin(time * 2 + index) * 0.02,
          Math.sin(turn) * spread,
        );
        egg.rotation.set(
          0.25 * Math.sin(time + index),
          time * 0.4 + index,
          0.2,
        );
        shown += 1;
      });
    },
  };
}
