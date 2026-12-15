import type { Material, WebGLProgramParametersWithUniforms } from "three";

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
}

export const createHolo = (): HoloUniforms => ({
  holoFade: { value: 0 },
  holoOn: { value: 0 },
  holoReveal: { value: -10 },
  holoTime: { value: 0 },
});

const declarations = `
varying float vHoloY;
uniform float holoOn;
uniform float holoReveal;
uniform float holoFade;
uniform float holoTime;`;

const drawn = `
if (holoOn > 0.5) {
  float holoBelow = holoReveal - vHoloY;
  if (holoBelow > 0.0) {
    vec3 holoView = normalize(vViewPosition);
    float holoRim = pow(1.0 - clamp(abs(dot(normal, holoView)), 0.0, 1.0), 1.4);
    float holoLine = step(0.55, fract(vHoloY * 44.0 - holoTime * 1.7));
    float holoDither = fract(sin(dot(floor(gl_FragCoord.xy * 0.5), vec2(12.9898, 78.233))) * 43758.5453);
    if (holoDither > holoFade * (0.28 + 0.72 * max(holoLine * 0.75, holoRim))) discard;
    gl_FragColor.rgb = vec3(0.3, 0.88, 1.0) * (0.35 + holoRim * 2.6 + holoLine * 0.4);
  }
  gl_FragColor.rgb += vec3(0.55, 1.0, 1.0) * exp(-abs(holoBelow) * 38.0) * 2.6 * holoFade;
}
#include <tonemapping_fragment>`;

// Adds the hologram to a material's shaders as they are built (after any other change the material makes to them).
export function addHolo(
  shader: WebGLProgramParametersWithUniforms,
  holo: HoloUniforms,
): void {
  Object.assign(shader.uniforms, holo);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying float vHoloY;")
    .replace(
      "#include <project_vertex>",
      "#include <project_vertex>\nvHoloY = (modelMatrix * vec4(transformed, 1.0)).y;",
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
