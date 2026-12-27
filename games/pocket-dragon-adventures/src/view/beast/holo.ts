import {
  Color,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from "three";

// The hologram the dragon beams in as: every one of its materials can be drawn, below a level that sweeps down from its head to its paws,
// as cyan light instead of itself: bright at its edges (where the surface turns away from the eye), striped with scan lines that run up
// it, and see-through (whole pixels left out in a fine dither, so nothing needs sorting). A bright band of light marks the level, where
// the dragon is turning from light into itself. With the hologram off, the materials are drawn as they are.
export interface HoloUniforms {
  readonly holoOn: { value: number };
  // The height in the world (metres) below which the dragon is still light.
  readonly holoReveal: { value: number };
  // How much of the hologram shows, 0 (none: the dragon is not there yet) to 1.
  readonly holoFade: { value: number };
  readonly holoTime: { value: number };
  // Power running through it (`fx/surge.ts`): its colour, how strong, and how far up from the ground it has come (metres).
  readonly powerTint: { value: Color };
  readonly powerOn: { value: number };
  readonly powerUp: { value: number };
}

export const createHolo = (): HoloUniforms => ({
  holoFade: { value: 0 },
  holoOn: { value: 0 },
  holoReveal: { value: -10 },
  holoTime: { value: 0 },
  powerOn: { value: 0 },
  powerTint: { value: new Color() },
  powerUp: { value: 0 },
});

const declarations = `
varying float vHoloY;
varying vec3 vHoloAt;
uniform vec3 powerTint;
uniform float powerOn;
uniform float powerUp;
uniform float holoOn;
uniform float holoReveal;
uniform float holoFade;
uniform float holoTime;
float powerBit(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float powerSoft(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(powerBit(i), powerBit(i + vec3(1, 0, 0)), f.x), mix(powerBit(i + vec3(0, 1, 0)), powerBit(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(powerBit(i + vec3(0, 0, 1)), powerBit(i + vec3(1, 0, 1)), f.x), mix(powerBit(i + vec3(0, 1, 1)), powerBit(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

const drawn = `
if (holoOn > 0.5) {
  float holoBelow = holoReveal - vHoloY;
  if (holoBelow > 0.0) {
    vec3 holoView = normalize(vViewPosition);
    float holoRim = pow(max(1.0 - clamp(abs(dot(normal, holoView)), 0.0, 1.0), 0.0), 1.4);
    float holoLine = step(0.55, fract(vHoloY * 44.0 - holoTime * 1.7));
    float holoDither = fract(sin(dot(floor(gl_FragCoord.xy * 0.5), vec2(12.9898, 78.233))) * 43758.5453);
    if (holoDither > holoFade * (0.28 + 0.72 * max(holoLine * 0.75, holoRim))) discard;
    gl_FragColor.rgb = vec3(0.3, 0.88, 1.0) * (0.35 + holoRim * 2.6 + holoLine * 0.4);
  }
  gl_FragColor.rgb += vec3(0.55, 1.0, 1.0) * exp(-abs(holoBelow) * 38.0) * 2.6 * holoFade;
}
// Power: it runs in veins under the hide, up from the paws, and burns at the edges of it.
if (powerOn > 0.002) {
  vec3 powerAt = vHoloAt * 19.0;
  powerAt += 0.8 * vec3(powerSoft(powerAt * 1.3), powerSoft(powerAt * 1.3 + 7.0), powerSoft(powerAt * 1.3 + 13.0));
  float powerVein = pow(max(1.0 - abs(2.0 * powerSoft(powerAt) - 1.0), 0.0), 9.0) + 0.55 * pow(max(1.0 - abs(2.0 * powerSoft(powerAt * 2.3 + 3.0) - 1.0), 0.0), 9.0);
  float powerBeat = 0.65 + 0.35 * sin(holoTime * 17.0 - vHoloY * 13.0);
  float powerHere = 1.0 - smoothstep(-0.05, 0.12, vHoloY - powerUp);
  float powerFront = exp(-abs(vHoloY - powerUp) * 16.0);
  float powerRim = pow(max(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 0.0), 2.4);
  gl_FragColor.rgb += powerTint * powerOn * (powerHere * (powerVein * powerBeat * 1.5 + powerRim * 0.55) + powerFront * 0.7);
}
#include <tonemapping_fragment>`;

// Adds the hologram to a material's shaders as they are built (after any other change the material makes to them).
export function addHolo(
  shader: WebGLProgramParametersWithUniforms,
  holo: HoloUniforms,
): void {
  Object.assign(shader.uniforms, holo);
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\nvarying float vHoloY;\nvarying vec3 vHoloAt;",
    )
    .replace(
      "#include <project_vertex>",
      "#include <project_vertex>\nvHoloY = (modelMatrix * vec4(transformed, 1.0)).y;\nvHoloAt = position;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>${declarations}`)
    .replace("#include <tonemapping_fragment>", drawn);
}

// Gives a plain material the hologram.
export function withHolo<M extends Material>(
  material: M,
  holo: HoloUniforms,
): M {
  material.onBeforeCompile = (shader) => addHolo(shader, holo);
  return material;
}
