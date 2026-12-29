import {
  Color,
  MeshPhysicalMaterial,
  type MeshPhysicalMaterialParameters,
  type MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms,
} from "three";

// What the townsfolk are made of. Every material here is lit as the real stuff is (three's own physical light) and then given what makes
// it that stuff and no other: the grain of a waffle knit, the ribs of a cuff, light that has been under skin. The extra is written as
// pieces of shader and worked out from where a point is, so nothing blurs close to and no picture has to be carried for it.

// How solid what is painted with it is (1, or less for someone who comes between the camera and the player).
export interface Tone {
  readonly fade?: { value: number };
}

// Turned once a frame: the time in seconds, and how many dots high the picture is.
export const clock = { value: 0 };
export const tall = { value: 900 };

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
  vec3 bent = abs(d) * n - much * sign(d) * (up * r + along * s);
  // (Seen edge on there is nothing to work it out from: the surface stays as it is.)
  return dot(bent, bent) > 1e-20 ? normalize(bent) : n;
}
// How much of a fine pattern of this many repeats can still be seen: gone where a repeat is smaller than the picture's own grain.
float seen_(vec2 at) { vec2 w = fwidth(at); return 1.0 - smoothstep(0.22, 0.6, max(w.x, w.y)); }
float line_(float d, float half_) { float w = fwidth(d) + 1e-5; return 1.0 - smoothstep(half_ - w * 0.5, half_ + w, abs(d)); }`;

// Something faded is drawn through a fine screen: fewer of its points the fainter it is, so what is behind it shows.
export const fading = `
  if (uFade < 0.99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > uFade) discard;`;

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
}

export function matter<M extends MeshStandardMaterial>(
  material: M,
  tone: Tone,
  extra: Extra,
): M {
  if (extra.laid === true)
    material.defines = { ...material.defines, USE_UV: "" };
  const { fade } = tone;
  const fades = fade !== undefined;
  material.customProgramCacheKey = () =>
    `ww3-person-${extra.key}${fades ? "-fades" : ""}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, extra.uniforms ?? {}, {
      ...(fades ? { uFade: fade } : {}),
      uClock: clock,
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vRest;\nuniform float uClock;\n${extra.vertexHead ?? ""}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\n  vRest = position;\n${extra.move ?? ""}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vRest;\nuniform float uClock;${fades ? "\nuniform float uFade;" : ""}`,
      )
      .replace("void main() {", `${tools}\n${extra.head ?? ""}\nvoid main() {`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n${fades ? fading : ""}\n${extra.colour ?? ""}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>\n${extra.surface ?? ""}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n${extra.glow ?? ""}`,
      );
  };
  return material;
}

// A plain stuff for things people hold: a colour, how rough, how clear its lacquer.
export const plain = (
  colour: string,
  more: MeshPhysicalMaterialParameters = {},
): MeshPhysicalMaterial =>
  matter(
    new MeshPhysicalMaterial({
      clearcoatRoughness: 0.15,
      color: new Color(colour),
      roughness: 0.6,
      ...more,
    }),
    {},
    { key: "plain-stuff" },
  );

// The same number for the same person every time, for what is their own.
export { scatter } from "../../world/scatter.ts";

// A small seeded noise (the view's own; the rules never use it).
export function noise(seed: number): () => number {
  let state = seed >>> 0 || 7;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4_294_967_296;
  };
}
