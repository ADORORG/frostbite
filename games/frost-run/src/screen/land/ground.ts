import { MeshStandardMaterial } from "three";

import { noiseCode, grain, shaderTime, visionDepth, wake } from "../shaders.ts";
import { type Place, placeAt } from "./places.ts";

// What the place is made of: packed snow that the wind has ribbed, worn through in patches to old blue ice with cracks and light in it; cliffs
// of ice in bands; and snow lying on whatever faces up. One material for the slabs, the stones and the spires, told apart by `stone`.
export interface Ground {
  readonly material: MeshStandardMaterial;
  readonly show: (place: Place) => void;
}

export function createGround(stone: "ice" | "rock" | "slab"): Ground {
  const first = placeAt(0);
  const uniforms = {
    uIce: { value: first.ice },
    uGrain: grain,
    uShade: { value: first.below },
    uSnow: { value: first.snow },
    uTime: shaderTime,
    uVision: visionDepth,
    uWake: wake,
  };
  const material = new MeshStandardMaterial({ metalness: 0, roughness: 0.85 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vAt;\nvarying vec3 vUpright;",
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 stood = vec4(transformed, 1.0);
        vec3 faced = objectNormal;
        #ifdef USE_INSTANCING
          stood = instanceMatrix * stood;
          faced = mat3(instanceMatrix) * faced;
        #endif
        vAt = (modelMatrix * stood).xyz;
        vUpright = normalize(mat3(modelMatrix) * faced);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vAt; varying vec3 vUpright;
        uniform vec3 uSnow; uniform vec3 uIce; uniform vec3 uShade; uniform float uTime; uniform float uVision; uniform float uWake;
        float shine;
        ${noiseCode}
        // Cracks: where two noises are nearly alike.
        float crack(vec2 p) {
          float a = abs(noise(p) - 0.5);
          float b = abs(noise(p * 0.47 + 31.0) - 0.5);
          return smoothstep(0.028, 0.0, a) * 0.8 + smoothstep(0.018, 0.0, b);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float up = smoothstep(0.45, 0.85, normalize(vUpright).y);
        vec3 lit = vec3(0.0);
        ${stone === "slab" ? slabCode : stoneCode(stone)}`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(roughness, 0.18, shine);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += lit;
        vec2 grain = floor(vAt.xz * 26.0 + vAt.y * 17.0);
        float seed = hashed(grain);
        totalEmissiveRadiance += vec3(0.9, 0.96, 1.0) * step(0.9965, seed) * pow(max(0.0, sin(uTime * 1.7 + seed * 900.0 + dot(cameraPosition.xz, vec2(1.7, 2.3)))), 6.0) * 1.3 * up;`,
      );
    if (stone === "slab")
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec2 lean = vec2(drift(vAt.xz + vec2(0.06, 0.0)) - drift(vAt.xz - vec2(0.06, 0.0)), drift(vAt.xz + vec2(0.0, 0.06)) - drift(vAt.xz - vec2(0.0, 0.06)));
        normal = normalize(normal - (viewMatrix * vec4(lean.x, 0.0, lean.y, 0.0)).xyz * 1.5 * up * (1.0 - shine * 0.85));`,
      );
    if (stone === "slab")
      shader.fragmentShader = shader.fragmentShader.replace(
        "void main() {",
        `// How the snow lies: long low ribs across the wind, and small lumps.
        float drift(vec2 p) {
          vec2 q = vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6);
          return 0.55 * noise(vec2(q.x * 0.7, q.y * 2.6 + noise(q * 0.5) * 2.0)) + 0.16 * noise(p * 5.5);
        }
        void main() {`,
      );
  };
  material.customProgramCacheKey = () => `ground-${stone}`;
  return {
    material,
    show(place) {
      uniforms.uIce.value = place.ice;
      uniforms.uShade.value = place.below;
      uniforms.uSnow.value = place.snow;
    },
  };
}

const slabCode = `
  float worn = smoothstep(0.56, 0.64, cloudy(vAt.xz * 0.24 + 5.3));
  float lines = crack(vAt.xz * 0.55) * worn;
  float thin = crack(vAt.xz * 1.5 + 9.0) * worn * 0.45;
  vec3 snow = uSnow * (0.80 + 0.22 * drift(vAt.xz)) * mix(vec3(1.0), uShade * 1.25, 0.16 * noise(vAt.xz * 0.35));
  vec3 bare = mix(uIce * 0.42, uIce * 0.85, cloudy(vAt.xz * 1.1)) + 0.05;
  bare = mix(bare, vec3(0.86, 0.97, 1.0), clamp(lines + thin, 0.0, 1.0) * 0.8);
  vec3 top = mix(snow, bare, worn);
  // The cliff: bands of older and older ice, darker towards the water, with light coming through at the lip.
  float band = 0.5 + 0.5 * sin(vAt.y * 26.0 + noise(vAt.xz * 1.4) * 5.0);
  vec3 cliff = mix(uIce * 0.38, uIce * 1.05, smoothstep(-1.3, 0.0, vAt.y)) * (0.78 + 0.3 * band);
  diffuseColor.rgb = mix(cliff, top, up);
  shine = max(worn * up, (1.0 - up) * 0.6);
  lit = uIce * (worn * up * (0.05 + 0.30 * uWake) + lines * up * 0.55 * uWake + (1.0 - up) * smoothstep(-0.8, 0.0, vAt.y) * (0.16 + 0.22 * uWake));
  float net = step(0.965, fract(vAt.x * 0.5)) + step(0.965, fract(vAt.z * 0.5));
  lit += vec3(0.16, 0.5, 0.95) * uVision * (0.10 + 0.42 * min(net, 1.0)) * up;`;
const stoneCode = (stone: "ice" | "rock"): string => `
  float vein = noise(vAt.xy * 1.6 + vAt.z) * 0.5 + 0.5 * noise(vAt.zy * 3.1);
  vec3 rock = ${stone === "rock" ? "mix(vec3(0.10, 0.12, 0.24), vec3(0.26, 0.29, 0.48), vein)" : "mix(uIce * 0.45, uIce * 1.1 + 0.12, vein)"};
  diffuseColor.rgb = mix(rock, uSnow, up);
  shine = (1.0 - up) * ${stone === "rock" ? "0.25" : "0.7"};
  lit = ${stone === "rock" ? "vec3(0.0)" : "uIce * (1.0 - up) * (0.18 + 0.4 * uWake)"} + vec3(0.1, 0.3, 0.6) * uVision * 0.35;`;
