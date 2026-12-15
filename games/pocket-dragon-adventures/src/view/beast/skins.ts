import { Color, type WebGLProgramParametersWithUniforms } from "three";

// How the dragon's fur and cloth are painted, worked out for each pixel from where it lies on the body at rest, so stripes stay crisp
// however near the camera comes. The model carries, at each point of its fur, which stripes run across it and how strongly (a phase and
// an amount), how pale it is (belly, cheeks, chin) and how dark (ears, tail tip, the rims of the eyes): the sculpt worked them out in
// Blender. Here they become tiger stripes with ragged, wobbling edges, pale fur with a broken edge, ears dark only toward their tips,
// and a fine grain of fur over all of
// it, its relief catching the light. Cloth gets pale flecks in its weave and a faint thread texture.
export const noiseGlsl = `
float beastHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float beastNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(beastHash(i), beastHash(i + vec3(1.0, 0.0, 0.0)), f.x),
                 mix(beastHash(i + vec3(0.0, 1.0, 0.0)), beastHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(beastHash(i + vec3(0.0, 0.0, 1.0)), beastHash(i + vec3(1.0, 0.0, 1.0)), f.x),
                 mix(beastHash(i + vec3(0.0, 1.0, 1.0)), beastHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
vec3 beastBump(vec3 position, vec3 normal, float height, float face) {
  vec3 sx = dFdx(position);
  vec3 sy = dFdy(position);
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1) * face;
  vec2 slope = vec2(dFdx(height), dFdy(height));
  vec3 grad = sign(det) * (slope.x * r1 + slope.y * r2);
  return normalize(abs(det) * normal - grad);
}`;

export interface Coat {
  readonly coat: string;
  readonly cream: string;
  readonly stripe: string;
  readonly dark: string;
}

export const tigerCoat: Coat = {
  coat: "#e3892c",
  cream: "#efe2c8",
  dark: "#2b2321",
  stripe: "#22150e",
};

const vertex = (
  shader: WebGLProgramParametersWithUniforms,
  extra: string,
  assign: string,
): void => {
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>\nvarying vec3 vRest;\n${extra}`,
    )
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>\nvRest = position;\n${assign}`,
    );
};

// Paints fur from the model's paint channels (`paintA`: stripe phase and amount; `paintB`: pale and dark), with a fur relief of
// `bump` metres (none on the plainest quality).
export function addFur(
  shader: WebGLProgramParametersWithUniforms,
  coat: Coat,
  bump: number,
): void {
  shader.uniforms.furCoat = { value: new Color(coat.coat) };
  shader.uniforms.furCream = { value: new Color(coat.cream) };
  shader.uniforms.furStripe = { value: new Color(coat.stripe) };
  shader.uniforms.furDark = { value: new Color(coat.dark) };
  shader.uniforms.furBump = { value: bump };
  vertex(
    shader,
    "attribute vec2 paintA;\nattribute vec2 paintB;\nvarying vec2 vPaintA;\nvarying vec2 vPaintB;",
    "vPaintA = paintA;\nvPaintB = paintB;",
  );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
varying vec3 vRest;
varying vec2 vPaintA;
varying vec2 vPaintB;
uniform vec3 furCoat;
uniform vec3 furCream;
uniform vec3 furStripe;
uniform vec3 furDark;
uniform float furBump;
${noiseGlsl}`,
    )
    .replace(
      "vec4 diffuseColor = vec4( diffuse, opacity );",
      `float furGrain = beastNoise(vRest * 260.0);
float furWob = beastNoise(vRest * 13.0 + 7.3) * 2.0 - 1.0;
float furJag = beastNoise(vRest * 58.0) - 0.5;
float furWave = sin(vPaintA.x + furWob * 2.1 + furJag * 1.1) * 0.5 + 0.5;
float furEdge = mix(1.05, 0.66, clamp(vPaintA.y, 0.0, 1.0));
float furStripeOn = smoothstep(furEdge, furEdge + 0.035, furWave) * step(0.01, vPaintA.y);
float furPale = smoothstep(0.42, 0.58, vPaintB.x + furJag * 0.45);
vec3 furColour = mix(furCoat, furCream, furPale);
furColour = mix(furColour, furStripe, furStripeOn * (1.0 - furPale * 0.7));
float furDarkness = clamp(vPaintB.y, 0.0, 1.0);
if (abs(vRest.x) > 0.15) furDarkness *= smoothstep(0.2, 0.29, abs(vRest.x));
furColour = mix(furColour, furDark, furDarkness);
furColour *= 0.92 + 0.14 * furGrain;
float furHeight = (furGrain * 0.6 + beastNoise(vRest * 640.0) * 0.4) * furBump;
vec4 diffuseColor = vec4(furColour, opacity);`,
    )
    .replace(
      "#include <normal_fragment_maps>",
      "#include <normal_fragment_maps>\nif (furBump > 0.0) normal = beastBump(-vViewPosition, normal, furHeight, faceDirection);",
    );
}

// Cloth: its own colour (from the model, with its creases), pale flecks in the dye, and a faint weave.
export function addCloth(
  shader: WebGLProgramParametersWithUniforms,
  bump: number,
): void {
  shader.uniforms.clothBump = { value: bump };
  vertex(shader, "", "");
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>\nvarying vec3 vRest;\nuniform float clothBump;\n${noiseGlsl}`,
    )
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
float clothFleck = smoothstep(0.7, 0.76, beastNoise(vRest * 80.0)) * 0.45 + smoothstep(0.8, 0.84, beastNoise(vRest * 190.0 + 5.0)) * 0.3;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.81, 0.73), clamp(clothFleck, 0.0, 1.0));
diffuseColor.rgb *= 0.95 + 0.1 * beastNoise(vRest * 21.0);
float clothHeight = (sin(vRest.x * 1500.0 + vRest.z * 700.0) * sin(vRest.y * 1500.0) * 0.5 + 0.5) * clothBump;`,
    )
    .replace(
      "#include <normal_fragment_maps>",
      "#include <normal_fragment_maps>\nif (clothBump > 0.0) normal = beastBump(-vViewPosition, normal, clothHeight, faceDirection);",
    );
}
