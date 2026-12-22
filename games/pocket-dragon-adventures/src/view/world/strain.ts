import type { Material } from "three";

import { countOf } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { crackPicture, crackSpan, spans } from "./stone.ts";

// The Depths coming apart: cracks that run out through the walls, the floors and the vault with every egg that is lifted, and stay. The
// picture of how rock breaks (`stone.ts`) is laid over every hall in the shader; the strain (0 whole, 1 for each egg) lets more of it open,
// further along and wider, and past the first, light the colour of embers shows in their depths. The same patch weathers the stone: damp
// and dry, warm and cool, in patches wider than its picture, so no two stretches of hall look alike.
const strain = { value: 0 };
const strainTime = { value: 0 };
// How hot the cracks glow just now: they flare with every shock and cool again.
const strainHeat = { value: 0 };

// The face of the hall a point is on, as a place on the pictures: taken from the way the face looks.
export const facing = `
varying vec3 vStrainAt;
vec2 strainPlace() {
  vec3 face = abs(normalize(cross(dFdx(vStrainAt), dFdy(vStrainAt))));
  return face.y > 0.6 ? vStrainAt.xz : face.x > face.z ? vStrainAt.zy : vStrainAt.xy;
}`;

// Lets a hall's stone weather and crack.
export function straining<M extends Material>(material: M): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      strain,
      strainHeat,
      strainMap: { value: crackPicture() },
      strainTime,
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vStrainAt;",
      )
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvStrainAt = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
${facing}
uniform sampler2D strainMap;
uniform float strain;
uniform float strainTime;
uniform float strainHeat;
float strainCore = 0.0;`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
{
  vec3 p = vStrainAt;
  float broad = sin(p.x * 0.61 + sin(p.z * 0.43 + p.y * 0.5) * 1.9) * sin(p.z * 0.53 + sin(p.x * 0.37) * 1.6 + p.y * 0.4);
  float warmth = sin(p.x * 0.23 + 1.3) * sin(p.z * 0.29 + p.y * 0.6 + 0.7);
  float foot = 1.0 - smoothstep(0.0, 0.55, p.y);
  diffuseColor.rgb *= (0.92 + 0.24 * broad) * mix(vec3(0.93, 1.0, 1.05), vec3(1.07, 1.0, 0.9), 0.5 + 0.5 * warmth);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.70, 0.60), foot * 0.55 * step(0.02, p.y));
}
if (strain > 0.01) {
  vec4 mark = texture2D(strainMap, strainPlace() / ${spans.wall.toFixed(1)} + 0.13);
  float open = smoothstep(0.0, 0.16, strain * 0.36 - mark.g);
  float inside = (0.5 - mark.r) * ${crackSpan.toFixed(2)} + mix(-0.03, 0.004 * strain, open);
  // Only here and there, deep down, is it still hot.
  float ember = 0.5 + 0.5 * sin(vStrainAt.x * 2.7 + sin(vStrainAt.z * 2.1) * 2.0 + vStrainAt.y * 3.1);
  strainCore = smoothstep(0.004, 0.022, inside) * mix(ember * ember, 1.0, clamp(strain - 2.0, 0.0, 1.0));
  // The broken rim is paler than the weathered face, and the crack itself is dark.
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25 + 0.02, 0.6 * mark.b * open);
  diffuseColor.rgb *= 1.0 - 0.94 * smoothstep(-0.004, 0.003, inside);
}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
if (strainCore > 0.0)
  totalEmissiveRadiance += vec3(1.0, 0.24, 0.03) * strainCore * (0.62 * max(0.0, strain - 0.8) + 0.8 * strainHeat) * (0.6 + 0.3 * sin(strainTime * 2.3 + vStrainAt.x * 0.8 + vStrainAt.z * 0.6));`,
      );
  };
  return material;
}

// Moves the cracks on toward what the run's eggs have done to the Depths: quickly as each shock comes, never all at once; `shock` (0 to 1) is how hard they are
// shaking now.
export function strainOn(
  state: PlayState,
  dt: number,
  time: number,
  shock = 0,
): number {
  strainHeat.value = Math.max(shock, strainHeat.value * Math.exp(-0.9 * dt));
  const wanted = countOf(state.eggs);
  strain.value =
    state.tick < 2 || wanted < strain.value - 1.5
      ? wanted
      : strain.value + (wanted - strain.value) * (1 - Math.exp(-1.5 * dt));
  strainTime.value = time;
  return strain.value;
}
