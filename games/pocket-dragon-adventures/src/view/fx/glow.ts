import {
  AdditiveBlending,
  NormalBlending,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  type Vector3,
} from "three";

import baked from "../world/data/billows.json" with { type: "json" };
import { pictured } from "../world/stone.ts";

// Billboards: flames, sparks, embers, motes, dust and smoke, all drawn as quads that always face the camera. One mesh holds a whole pool of
// them, so a thousand sparks cost one draw. The glowing pool adds its light to the picture (and blooms); the smoke pool veils what is
// behind it. Each has a place, a size, a colour with its strength, and a kind: 0 a soft round glow (or, in the smoke pool, a puff), 1 a
// flame. The flames and the puffs are real ones: hot smoke and fire solved cell by cell in three dimensions, looked at from the side, and
// kept as sixty-four pictures each (`billows.json`): how lit it is from above, from below, how hot, and how thick.
const vertex = /* glsl */ `
  attribute vec4 spot;
  attribute vec4 tint;
  attribute vec3 kind;
  varying vec2 vUv;
  varying vec4 vTint;
  varying float vKind;
  varying float vAge;
  varying float vSeed;
  void main() {
    vUv = uv;
    vTint = tint;
    vKind = kind.x;
    vAge = kind.y;
    vSeed = kind.z < 0.0 ? fract(spot.x * 13.1 + spot.z * 7.7) : kind.z;
    vec4 centre = modelViewMatrix * vec4(spot.xyz, 1.0);
    // One about to go through the lens thins away.
    vTint.a *= smoothstep(0.3 + spot.w * 0.3, 0.9 + spot.w * 1.6, -centre.z);
    vec2 corner = position.xy;
    #ifdef SMOKE
      // No two puffs the same way up, or the same way round.
      float turn = (vSeed - 0.5) * 1.5;
      corner = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * corner * 1.5;
      if (fract(vSeed * 7.0) > 0.5) vUv.x = 1.0 - vUv.x;
    #else
      if (vKind > 0.5) {
        corner = vec2(corner.x, corner.y + 0.24) * 1.75;
        if (fract(vSeed * 7.0) > 0.5) vUv.x = 1.0 - vUv.x;
      }
    #endif
    centre.xy += corner * spot.w;
    gl_Position = projectionMatrix * centre;
  }
`;

const fragment = /* glsl */ `
  uniform float time;
  uniform sampler2D film;
  uniform vec3 above;
  uniform vec3 below;
  varying vec2 vUv;
  varying vec4 vTint;
  varying float vKind;
  varying float vAge;
  varying float vSeed;
  // The film at a moment of it (0 to 64), one picture melting into the next.
  vec4 filmAt(float moment) {
    float a = floor(moment);
    vec2 at = vec2(vUv.x, 1.0 - vUv.y) * 0.985 + 0.0075;
    vec2 one = vec2(mod(a, 8.0), floor(mod(a, 64.0) / 8.0));
    float b = mod(a + 1.0, 64.0);
    vec2 two = vec2(mod(b, 8.0), floor(b / 8.0));
    return mix(texture2D(film, (one + at) / 8.0), texture2D(film, (two + at) / 8.0), moment - a);
  }
  void main() {
    #ifdef SMOKE
      vec4 puff = filmAt(2.0 + 58.0 * clamp(vAge, 0.0, 0.999));
      vec3 lit = vTint.rgb * (0.28 + above * 1.25 * puff.r + below * 0.8 * puff.g);
      lit += vKind * vec3(1.6, 0.55, 0.12) * puff.b * (1.0 - vAge);
      gl_FragColor = vec4(lit, puff.a * vTint.a);
    #else
      if (vKind < 0.5) {
        float a = smoothstep(1.0, 0.0, length(vUv * 2.0 - 1.0));
        gl_FragColor = vec4(vTint.rgb * a * a * vTint.a, 1.0);
        return;
      }
      vec4 fire = filmAt(fract(time * 0.62 * (0.85 + 0.3 * fract(vSeed * 3.0)) + vSeed) * 64.0);
      float hot = fire.b * fire.a;
      // Deep red where it is thin, its own colour through its body, near white only at its heart.
      vec3 body = vTint.rgb * vec3(0.55, 0.22, 0.10) * smoothstep(0.02, 0.30, hot);
      body += vTint.rgb * smoothstep(0.22, 0.80, hot) * 0.62;
      body += vec3(1.0, 0.72, 0.34) * smoothstep(0.72, 1.0, hot) * 0.42;
      body += vTint.rgb * vec3(0.22, 0.08, 0.04) * fire.g * fire.a * 0.4;
      gl_FragColor = vec4(body * vTint.a, 1.0);
    #endif
  }
`;

let films: { readonly fire: Texture; readonly puff: Texture } | null = null;
export const filmOf = (name: "fire" | "puff"): Texture => {
  films ??= {
    fire: pictured(baked.fire, false, false),
    puff: pictured(baked.puff, false, false),
  };
  return films[name];
};
// The light the smoke hangs in, from over it and from under it.
export const smokeLight = {
  above: { value: new Color("#ffffff") },
  below: { value: new Color("#8a6a55") },
};

export interface Glows {
  readonly mesh: Mesh;
  // Sets one glow (index from 0 to the pool's size); `strength` 0 hides it.
  set(
    index: number,
    at: Vector3,
    size: number,
    colour: Color,
    strength: number,
    kind: 0 | 1,
    // How far through its life it is (0 to 1), and what makes it differ from the next (its place, if left out).
    age?: number,
    seed?: number,
  ): void;
  // Hides every glow from `from` on.
  clearFrom(from: number): void;
  // Sends the changes to the graphics and moves the flames on.
  commit(time: number): void;
  readonly size: number;
}

// `smoke` makes the pool darken and veil what is behind it (dust, smoke) instead of adding light.
export function createGlows(size: number, smoke = false): Glows {
  const base = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.setAttribute("position", base.getAttribute("position"));
  geometry.setAttribute("uv", base.getAttribute("uv"));
  const spots = new InstancedBufferAttribute(
    new Float32Array(size * 4),
    4,
  ).setUsage(DynamicDrawUsage);
  const tints = new InstancedBufferAttribute(
    new Float32Array(size * 4),
    4,
  ).setUsage(DynamicDrawUsage);
  const kinds = new InstancedBufferAttribute(
    new Float32Array(size * 3),
    3,
  ).setUsage(DynamicDrawUsage);
  geometry.setAttribute("spot", spots);
  geometry.setAttribute("tint", tints);
  geometry.setAttribute("kind", kinds);
  geometry.instanceCount = size;
  const material = new ShaderMaterial({
    blending: smoke ? NormalBlending : AdditiveBlending,
    defines: smoke ? { SMOKE: "" } : {},
    depthWrite: false,
    fragmentShader: fragment,
    transparent: true,
    uniforms: {
      ...smokeLight,
      film: { value: filmOf(smoke ? "puff" : "fire") },
      time: { value: 0 },
    },
    vertexShader: vertex,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = smoke ? 9 : 10;
  return {
    clearFrom(from) {
      for (let i = from; i < size; i += 1) spots.setW(i, 0);
    },
    commit(time) {
      const uniform = material.uniforms.time;
      if (uniform !== undefined) uniform.value = time;
      spots.needsUpdate = true;
      tints.needsUpdate = true;
      kinds.needsUpdate = true;
    },
    mesh,
    set(index, at, scale, colour, strength, kind, age = 0, seed = -1) {
      if (index < 0 || index >= size) return;
      spots.setXYZW(index, at.x, at.y, at.z, strength > 0 ? scale : 0);
      tints.setXYZW(index, colour.r, colour.g, colour.b, strength);
      kinds.setXYZ(index, kind, age, seed);
    },
    size,
  };
}
