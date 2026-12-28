import { Color, type MeshStandardMaterial, Vector2, Vector3 } from "three";

import { crackSpan, spans } from "./stone.ts";
import { straining } from "./strain.ts";

// A wall about to give. It is the hall's own wall, stone for stone, with a fault run through it: cracks that fork out from one weak place,
// cut deep into the rock. What shows in them is worked out as if they were really there, by following the eye's line down between their
// sides, so the light moves behind the rims as the camera does. The light is all that has a colour, and it has every colour: they run
// outward along the cracks, swelling and fading, quicker and brighter the nearer the dragon is.
export interface Fault {
  readonly material: MeshStandardMaterial;
  // How strongly its light shows (0 to about 1.5), and the seconds it runs by.
  readonly power: { value: number };
  readonly time: { value: number };
}

const span = spans.wall.toFixed(1);
const reach = crackSpan.toFixed(2);

const head = `
uniform vec3 faultAt;
uniform vec2 faultAcross;
uniform float faultPower;
uniform float faultTime;
float faultInside = -1.0;
float faultLit = 0.0;
float faultOrder = 0.0;
float faultRim = 0.0;
float faultHalo = 0.0;
vec2 faultPlace;
float faultEdge(vec2 place) {
  vec4 mark = texture2D(strainMap, place);
  return (0.5 - mark.r) * ${reach} + 0.0015 + 0.007 * exp(-mark.g * 5.0);
}
// Every colour, one after another, none of them pale.
vec3 faultHue(float t) {
  vec3 hue = 0.5 + 0.5 * cos(6.2832 * (t + vec3(0.0, 0.33, 0.67)));
  return pow(max(hue, 0.0), vec3(1.7)) * 1.25;
}`;

const cut = `
{
  vec3 off = vStrainAt - faultAt;
  faultPlace = vec2(dot(off.xz, faultAcross), off.y) / ${span} + 0.5;
  vec4 mark = texture2D(strainMap, faultPlace);
  faultOrder = mark.g;
  // Widest where it began.
  faultInside = (0.5 - mark.r) * ${reach} + 0.0015 + 0.007 * exp(-mark.g * 5.0);
  faultRim = mark.b;
  // From far off the hairline cracks are finer than the picture can show: their glow fades rather than smearing.
  float coarse = clamp(max(fwidth(faultPlace.x), fwidth(faultPlace.y)) * 140.0, 0.0, 1.0);
  faultHalo = exp(-max(0.0, -faultInside) * 42.0) * (1.0 - 0.85 * coarse);
  faultInside -= 0.006 * coarse;
  // Fresh broken stone along the rims: paler, no moss on it.
  float grey = dot(diffuseColor.rgb, vec3(0.34, 0.45, 0.21));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey * 1.35 + 0.015), 0.72 * faultRim);
  float gap = smoothstep(-0.0012, 0.0012, faultInside);
  if (gap > 0.0) {
    // Down between its sides, along the line of sight, till it meets one of them or the bottom.
    vec3 sight = normalize(vStrainAt - cameraPosition);
    vec3 inward = normalize(vec3(faultAcross.y, 0.0, -faultAcross.x));
    float into = dot(sight, inward);
    inward *= sign(into);
    into = max(0.18, abs(into));
    vec2 slide = vec2(dot(sight.xz, faultAcross), sight.y) / into / ${span};
    float deep = 0.0;
    float most = 0.22;
    for (int k = 0; k < 9; k += 1) {
      float next = deep + most / 9.0;
      if (faultEdge(faultPlace + slide * next) < 0.0012 * next / most * 6.0) break;
      deep = next;
    }
    float along = deep / most;
    // It burns in the heart of the crack, in patches; its sides only catch the glow.
    float heart = smoothstep(0.005, 0.017, faultInside);
    float patchy = 0.45 + 0.55 * sin(faultPlace.x * 61.0 + sin(faultPlace.y * 47.0) * 2.2);
    faultLit = gap * (0.05 + pow(max(along, 0.0), 3.0) * (0.06 + 1.2 * heart * patchy));
    diffuseColor.rgb *= mix(1.0, 0.10 + 0.4 * (1.0 - along) * (1.0 - along), gap);
  }
}`;

// The rims are bevelled, as chipped rock is.
const bevel = `
{
  float rise = -0.016 * faultRim * smoothstep(-0.03, 0.0, faultInside) - 0.012 * smoothstep(-0.010, 0.002, faultInside);
  vec3 stepX = dFdx(-vViewPosition);
  vec3 stepY = dFdy(-vViewPosition);
  vec3 r1 = cross(stepY, normal);
  vec3 r2 = cross(normal, stepX);
  float area = dot(stepX, r1);
  vec3 lean = sign(area) * (dFdx(rise) * r1 + dFdy(rise) * r2);
  normal = normalize(abs(area) * normal - lean);
}`;

const shine = `
{
  float swell = 0.5 + 0.5 * sin(faultTime * 2.1 - faultOrder * 16.0);
  float pulse = 0.22 + 0.78 * swell * swell;
  vec3 hue = faultHue(faultOrder * 2.1 - faultTime * 0.16 + 0.12 * sin(faultTime * 0.7 + vStrainAt.y * 1.4));
  totalEmissiveRadiance += hue * faultPower * pulse * (1.5 * faultLit + 0.03 * faultHalo * faultHalo);
}`;

// The fault through the wall whose middle is at `at`, running along x or along z; `stone` is what the wall is made of.
export function faultThrough(
  stone: MeshStandardMaterial,
  at: Vector3,
  alongX: boolean,
): Fault {
  const material = straining(stone.clone());
  const power = { value: 0.4 };
  const time = { value: 0 };
  const crack = material.onBeforeCompile;
  material.emissive = new Color("#000000");
  material.onBeforeCompile = (shader, renderer) => {
    crack.call(material, shader, renderer);
    Object.assign(shader.uniforms, {
      faultAcross: { value: alongX ? new Vector2(1, 0) : new Vector2(0, 1) },
      faultAt: { value: at },
      faultPower: power,
      faultTime: time,
    });
    shader.fragmentShader = shader.fragmentShader
      .replace("float strainCore = 0.0;", `float strainCore = 0.0;${head}`)
      .replace("#include <map_fragment>", `#include <map_fragment>`)
      .replace("#include <color_fragment>", `#include <color_fragment>${cut}`)
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>${bevel}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>${shine}`,
      );
  };
  material.customProgramCacheKey = () => "fault";
  return { material, power, time };
}
