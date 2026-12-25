import type {
  MeshStandardMaterial,
  WebGLProgramParametersWithUniforms,
} from "three";

import { beckonGlow, beckonHead, beckonUniforms } from "./fx/beckon.ts";
import type { Tone } from "./palette.ts";

// What things are made of. Every material here is lit as the real stuff is (three's own physical light), and then given what makes it that
// stuff and no other: the grain of wood, the ribs of a cuff, light that has been under skin. The extra is written once as pieces of shader
// and worked out from where a point is, so nothing blurs close to and no picture has to be carried for it. Last of all, as every material of
// this world does, it greys with its room.

// A room without its colour is not dead grey: it is a moonlit painting in two inks, deep indigo in the shade and silver-lavender in the
// light, and its colour comes back into that.
export const moonlight = `
  float savageLum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
  vec3 savageInk = mix(vec3(0.42, 0.45, 1.25), vec3(0.86, 0.89, 1.08), smoothstep(0.03, 0.9, savageLum));
  vec3 savageGrey = savageInk * savageLum * 0.85;
  gl_FragColor.rgb = mix(savageGrey, gl_FragColor.rgb, savageColour);`;

// Noise that lives in space, so it crosses every seam unseen; and a normal bent by a height worked out on the spot.
export const tools = `
float hash_(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float soft_(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash_(i), hash_(i + vec3(1, 0, 0)), f.x), mix(hash_(i + vec3(0, 1, 0)), hash_(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash_(i + vec3(0, 0, 1)), hash_(i + vec3(1, 0, 1)), f.x), mix(hash_(i + vec3(0, 1, 1)), hash_(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float cloud_(vec3 p) { return soft_(p) * 0.52 + soft_(p * 2.03 + 7.1) * 0.27 + soft_(p * 4.1 + 3.7) * 0.14 + soft_(p * 8.3) * 0.07; }
vec3 bent_(vec3 n, float high, float much) {
  vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition);
  vec3 r = cross(b, n), s = cross(n, a);
  float d = dot(a, r);
  // No step is steeper than a cliff, or its edge glints pixel by pixel.
  float up = clamp(dFdx(high), -length(a), length(a)), along = clamp(dFdy(high), -length(b), length(b));
  return normalize(abs(d) * n - much * sign(d) * (up * r + along * s));
}
// How much of a fine pattern of this many repeats can still be seen: gone where a repeat is smaller than the picture's own grain.
float seen_(vec2 at) { vec2 w = fwidth(at); return 1.0 - smoothstep(0.22, 0.6, max(w.x, w.y)); }
float line_(float d, float half_) { float w = fwidth(d) + 1e-5; return 1.0 - smoothstep(half_ - w * 0.5, half_ + w, abs(d)); }`;

// Something faded is drawn through a fine screen: fewer of its points the fainter it is, so what is behind it shows.
export const fading = `
  if (savageFade < 0.99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > savageFade) discard;`;

export const clock = { value: 0 };
// How many dots high the picture is, for points that are given a size in dots.
export const tall = { value: 900 };

export interface Extra {
  // The name of the stuff: materials of one name share one shader.
  readonly key: string;
  // Whether it is worked out from where a point lies on the cloth (`vUv`) as well as in space.
  readonly laid?: boolean;
  // Declarations for the fragment shader.
  readonly head?: string;
  // Run once the colour is known (`diffuseColor`), before light.
  readonly colour?: string;
  // Run once the surface's way is known (`normal`, `roughnessFactor`, `metalnessFactor`).
  readonly surface?: string;
  // Run where light of its own is added (`totalEmissiveRadiance`).
  readonly glow?: string;
  // Added to the vertex shader: declarations, and what moves a vertex (`transformed`).
  readonly vertexHead?: string;
  readonly move?: string;
  readonly uniforms?: WebGLProgramParametersWithUniforms["uniforms"];
  // How much of the light that beckons it takes on (all, unless this says less). Its key must then be its own.
  readonly beckons?: number;
}

export function matter<M extends MeshStandardMaterial>(
  material: M,
  tone: Tone,
  extra: Extra,
): M {
  if (extra.laid === true)
    material.defines = { ...material.defines, USE_UV: "" };
  const { fade } = tone;
  material.customProgramCacheKey = () =>
    `savage-${extra.key}${fade === undefined ? "" : "-fades"}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, extra.uniforms ?? {}, beckonUniforms, {
      ...(fade === undefined ? {} : { savageFade: fade }),
      savageClock: clock,
      savageColour: tone,
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vRest;\nvarying vec3 vWhere_;\nuniform float savageClock;\n${extra.vertexHead ?? ""}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
  vRest = position;
${extra.move ?? ""}
  #ifdef USE_INSTANCING
    vWhere_ = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vWhere_ = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vRest;\nvarying vec3 vWhere_;\nuniform float savageColour;\nuniform float savageClock;${beckonHead}${fade === undefined ? "" : "\nuniform float savageFade;"}`,
      )
      .replace("void main() {", `${tools}\n${extra.head ?? ""}\nvoid main() {`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n${fade === undefined ? "" : fading}\n${extra.colour ?? ""}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>\n${extra.surface ?? ""}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n${extra.glow ?? ""}${beckonGlow(extra.beckons)}`,
      )
      .replace(
        "#include <dithering_fragment>",
        `${moonlight}\n  #include <dithering_fragment>`,
      );
  };
  return material;
}
