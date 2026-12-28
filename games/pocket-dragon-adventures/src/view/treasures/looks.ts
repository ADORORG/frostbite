import {
  type Material,
  MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms as Shader,
} from "three";

import baked from "../world/data/treasures.json" with { type: "json" };
import { pictured } from "../world/stone.ts";

// What the treasures are made of: gold, horn and enamel, mother-of-pearl, light itself, cut gems that throw colours about as they turn, the
// Glyph Lens's globe with an eye in it that looks around, and the Dragon Flute, whose writing lights as it is read. Each model carries its
// own colours, and in their alpha how much each part glows.
export const treasureClock = { value: 0 };
// How much of the flute's writing is alight (0 to 1).
export const fluteLight = { value: 0 };

const varyings = `
varying vec3 vOwn;
varying float vSeed;
uniform float treasureTime;`;

export function dressed(
  material: MeshStandardMaterial,
  glow: string,
  extra: Record<string, { value: unknown }> = {},
  declared = "",
): MeshStandardMaterial {
  // Told apart by what they add, or the renderer would draw them all with the first one's program.
  material.customProgramCacheKey = () => `${declared}${glow}`;
  material.onBeforeCompile = (shader: Shader) => {
    Object.assign(shader.uniforms, { treasureTime: treasureClock }, extra);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>${varyings}`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
  vOwn = position;
#ifdef USE_INSTANCING
  vSeed = fract(dot(instanceMatrix[3].xz, vec2(0.371, 0.713)));
#else
  vSeed = 0.0;
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>${varyings}\n${declared}`)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n${glow}`,
      );
  };
  return material;
}

const ownGlow = `
#if defined( USE_COLOR_ALPHA )
  totalEmissiveRadiance += vColor.rgb * vColor.a * 1.3;
  diffuseColor.a = 1.0;
#endif`;

// Light bent through a cut stone: what it would see behind each facet, split into its colours, and fire that jumps from facet to facet as
// it or the eye turns. `many` is how far its colour runs through the whole rainbow (0 keeps its own).
const gemGlow = (many: string): string => `
{
  vec3 toEye = normalize(vViewPosition);
  vec3 face = normalize(normal);
  float turn = treasureTime * 0.09 + vSeed + dot(face, vec3(0.31, 0.53, 0.22)) * 0.55 + vOwn.y * 0.9;
  vec3 rainbow = clamp(abs(fract(turn + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  rainbow = rainbow * rainbow * (3.0 - 2.0 * rainbow);
  #if defined( USE_COLOR_ALPHA )
    vec3 own = vColor.rgb;
  #else
    vec3 own = vec3(1.0);
  #endif
  vec3 body = mix(own, mix(vec3(0.10), rainbow, 0.94), ${many});
  vec3 deep = vec3(0.0);
  for (int k = 0; k < 3; k += 1) {
    vec3 way = refract(-toEye, face, 0.40 + 0.018 * float(k));
    vec3 back = normalize(floor(way * 3.2 + vSeed * 7.0) + 0.5 + 0.25 * way);
    vec3 out_ = reflect(way, back);
    float seen = pow(max(0.5 + 0.5 * sin(dot(out_, vec3(5.1, 7.3, 4.2)) + treasureTime * 0.35 + float(k) * 0.4), 0.0), 3.0);
    deep[k] = seen;
  }
  float rim = pow(max(1.0 - clamp(dot(face, toEye), 0.0, 1.0), 0.0), 2.4);
  float fire = pow(max(0.0, sin(dot(face, vec3(17.0, 23.0, 11.0)) + dot(toEye, vec3(9.0, 13.0, 7.0)) * 2.0 + treasureTime * 1.7 + vSeed * 40.0)), 24.0);
  float glint = max(deep.r, max(deep.g, deep.b));
  totalEmissiveRadiance += body * (0.07 + 0.62 * mix(deep, vec3(glint), 0.45)) + body * rim * 0.65 + vec3(1.0, 0.97, 0.92) * (fire * 1.5 + 0.22 * pow(max(glint, 0.0), 6.0));
  diffuseColor.rgb *= 0.35 * body;
  diffuseColor.a = 1.0;
}`;

export const gemLook = (many: boolean): MeshStandardMaterial =>
  dressed(
    new MeshStandardMaterial({
      flatShading: true,
      metalness: 0,
      roughness: 0.08,
      vertexColors: !many,
    }),
    gemGlow(many ? "1.0" : "0.0"),
  );

// The globe in the Glyph Lens: seas and golden lands with a light along their shores, and, on the side it looks from, an eye, its iris
// alive with fibres and its slit opening and closing, that glances about.
const globe = `
float dots(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float swell(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dots(i), dots(i + vec3(1, 0, 0)), f.x), mix(dots(i + vec3(0, 1, 0)), dots(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(dots(i + vec3(0, 0, 1)), dots(i + vec3(1, 0, 1)), f.x), mix(dots(i + vec3(0, 1, 1)), dots(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
const globeGlow = `
{
  vec3 on = normalize(vOwn);
  float step_ = floor(treasureTime * 0.45);
  vec2 from = vec2(dots(vec3(step_, 1.0, 0.0)), dots(vec3(step_, 2.0, 0.0))) - 0.5;
  vec2 next = vec2(dots(vec3(step_ + 1.0, 1.0, 0.0)), dots(vec3(step_ + 1.0, 2.0, 0.0))) - 0.5;
  vec2 glance = mix(from, next, smoothstep(0.0, 0.16, fract(treasureTime * 0.45))) * 0.42;
  vec3 front = normalize(vec3(glance.x, glance.y, 1.0));
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), front));
  vec3 top = cross(front, side);
  vec2 q = vec2(dot(on, side), dot(on, top)) / 0.56;
  float away = dot(on, front) > 0.0 ? length(q) : 9.0;
  float land = swell(on * 5.0) * 0.6 + swell(on * 11.0 + 3.0) * 0.28 + swell(on * 23.0) * 0.12;
  float shore = 1.0 - smoothstep(0.0, 0.022, abs(land - 0.53));
  vec3 sea = mix(vec3(0.004, 0.030, 0.075), vec3(0.010, 0.13, 0.20), swell(on * 7.0 + treasureTime * 0.05));
  vec3 ground = mix(vec3(0.42, 0.24, 0.055), vec3(0.10, 0.26, 0.12), swell(on * 16.0));
  vec3 skin = mix(sea, ground, smoothstep(0.52, 0.545, land));
  vec3 light = vec3(0.35, 1.0, 1.2) * shore * 0.75;
  // The eye.
  float round_ = atan(q.y, q.x);
  float fibre = swell(vec3(round_ * 9.0, away * 3.0, 1.0)) * 0.6 + swell(vec3(round_ * 26.0, away * 7.0, 4.0)) * 0.4;
  float iris = 1.0 - smoothstep(0.93, 0.98, away);
  float slit = 0.10 + 0.10 * (0.5 + 0.5 * sin(treasureTime * 0.8));
  float pupil = 1.0 - smoothstep(0.86, 1.0, length(vec2(q.x / slit, q.y / 0.72)));
  vec3 amber = mix(vec3(1.0, 0.62, 0.10), vec3(0.05, 0.75, 0.85), smoothstep(0.30, 0.86, away + (fibre - 0.5) * 0.35));
  float ring_ = smoothstep(0.80, 0.94, away);
  vec3 eye = amber * (0.35 + 0.95 * fibre) * (1.0 - 0.85 * ring_);
  diffuseColor.rgb = mix(skin, eye * 0.5, iris) * (1.0 - iris * pupil * 0.98);
  totalEmissiveRadiance += mix(light + skin * 0.25, eye * 1.15, iris) * (1.0 - iris * pupil);
  roughnessFactor = mix(0.38, 0.08, iris);
  diffuseColor.a = 1.0;
}`;

const standards: Readonly<Record<string, () => MeshStandardMaterial>> = {
  JW_Dark: () =>
    dressed(
      new MeshStandardMaterial({
        metalness: 0.15,
        roughness: 0.42,
        vertexColors: true,
      }),
      ownGlow,
    ),
  JW_Gem: () => gemLook(false),
  JW_Globe: () =>
    dressed(
      new MeshStandardMaterial({ metalness: 0, roughness: 0.3 }),
      globeGlow,
      {},
      globe,
    ),
  JW_Glow: () =>
    dressed(
      new MeshStandardMaterial({ roughness: 0.5, vertexColors: true }),
      ownGlow,
    ),
  // The Depths keep their reflections low, so gold is lit partly by its own warmth, as if by firelight.
  JW_Gold: () =>
    dressed(
      new MeshStandardMaterial({
        envMapIntensity: 3.2,
        metalness: 0.72,
        roughness: 0.3,
        vertexColors: true,
      }),
      `${ownGlow}
  float warm_ = pow(abs(0.5 + 0.5 * dot(normalize(normal), normalize(vec3(0.35, 0.8, 0.5)))), 2.0);
  totalEmissiveRadiance += diffuseColor.rgb * (0.05 + 0.32 * warm_);`,
    ),
  JW_Pearl: () =>
    dressed(
      new MeshStandardMaterial({
        metalness: 0,
        roughness: 0.28,
        vertexColors: true,
      }),
      `${ownGlow.replace("1.3", "0.5")}
  // The sheen of nacre: colours that slide as it turns.
  float lean = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
  totalEmissiveRadiance += diffuseColor.rgb * (0.5 + 0.5 * cos(6.2832 * (lean * 1.3 + vec3(0.0, 0.33, 0.67) + vOwn.y * 2.0))) * (0.10 + 0.5 * lean);`,
    ),
};

const made = new Map<string, MeshStandardMaterial>();
// The material a model's part asks for by name.
export function lookNamed(name: string): Material | null {
  const known = made.get(name);
  if (known !== undefined) return known;
  const make = standards[name];
  if (make === undefined) return null;
  const material = make();
  made.set(name, material);
  return material;
}

const flutes = new Map<boolean, MeshStandardMaterial>();
// The flute: bone, gold, bronze, horn and stones, each told apart by its mask (red for metal, green for roughness, blue for its writing).
// `before` is for one held up before the dragon's eyes, drawn over the dark that falls while it reads, and with a light of its own, so the
// whole length of it is seen from the first.
export function fluteLook(before = false): MeshStandardMaterial {
  const known = flutes.get(before);
  if (known !== undefined) return known;
  const { map, mask, normal } = baked.flute;
  const flute = dressed(
    new MeshStandardMaterial({
      envMapIntensity: 3,
      map: pictured(map, true, false),
      metalness: 1,
      transparent: before,
      normalMap: pictured(normal, false, false),
      roughness: 1,
    }),
    `
{
  vec3 is = texture2D(fluteMask, vMapUv).rgb;
  metalnessFactor = is.r * 0.72;
  roughnessFactor = max(0.12, is.g);
  float warm_ = pow(abs(0.5 + 0.5 * dot(normalize(normal), normalize(vec3(0.35, 0.8, 0.5)))), 2.0);
  totalEmissiveRadiance += diffuseColor.rgb * (${before ? "0.62" : "0.16"} + 0.55 * is.r * warm_ + 0.22 * warm_);
  // The writing fills with light from the mouthpiece on, burning at its edge.
  float along = vOwn.y / 1.2;
  float lit_ = smoothstep(along - 0.03, along + 0.03, fluteLight * 1.06);
  float edge_ = exp(-pow(abs((along - fluteLight * 1.06) * 22.0), 2.0)) * step(0.001, fluteLight);
  totalEmissiveRadiance += is.b * (vec3(0.10, 0.03, 0.008) + vec3(1.0, 0.52, 0.12) * lit_ * (2.2 + 0.5 * sin(treasureTime * 3.0 + along * 30.0)) + vec3(1.0, 0.9, 0.7) * edge_ * 4.0);
}`,
    { fluteLight, fluteMask: { value: pictured(mask, false, false) } },
    "uniform sampler2D fluteMask; uniform float fluteLight;",
  );
  flutes.set(before, flute);
  return flute;
}
