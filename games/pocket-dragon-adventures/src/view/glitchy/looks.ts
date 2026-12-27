import {
  AdditiveBlending,
  Color,
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms,
} from "three";

import type { GlitchyPictures } from "./load.ts";

// How Glitchy is drawn: little mint scales, and squares of it that have slipped, cyan and pink, that light up by turns. When it glitches, slices
// of it jump sideways and it comes apart in colours; and it can come out of nothing, or go, a square at a time.
export interface GlitchyClock {
  readonly time: { value: number };
  // How badly it is glitching (0 to 1), and how much of it is here (0 none, 1 all).
  readonly glitch: { value: number };
  readonly here: { value: number };
}
export const glitchyClock = (): GlitchyClock => ({
  glitch: { value: 0 },
  here: { value: 1 },
  time: { value: 0 },
});

const chance = `
float glitchBit(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`;

// Slices of it, a few at a time, jump to one side as it is seen; `more` more for a copy of it in one colour.
function slips(
  shader: WebGLProgramParametersWithUniforms,
  clock: GlitchyClock,
  more: number,
): void {
  Object.assign(shader.uniforms, clock);
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>\nvarying vec3 vRest; uniform float time; uniform float glitch;${chance}`,
    )
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvRest = position;",
    )
    .replace(
      "#include <project_vertex>",
      `#include <project_vertex>
float beatNow = floor(time * 17.0);
float slice = floor(position.y * 13.0 + position.z * 5.0);
float gone = step(1.0 - 0.55 * glitch, glitchBit(vec3(slice, beatNow, 3.0)));
mvPosition.x += (gone * (glitchBit(vec3(slice, beatNow, 7.0)) - 0.5) * 0.26 * glitch + ${more.toFixed(3)} * (0.25 + glitch)) * length(modelMatrix[1].xyz);
gl_Position = projectionMatrix * mvPosition;`,
    );
}
const whole = `
varying vec3 vRest; uniform float time; uniform float glitch; uniform float here;${chance}`;
const coming = `
vec3 square = floor(vRest * 30.0);
float comes = glitchBit(square) * 0.72 + 0.28 * clamp(vRest.y, 0.0, 1.0);
if (comes > here * 1.02) discard;
float edgeOf = smoothstep(here - 0.10, here, comes) * step(here, 0.995);`;

export function glitchySkin(
  pictures: GlitchyPictures,
  clock: GlitchyClock,
  wings: boolean,
): MeshStandardMaterial {
  const look = new MeshStandardMaterial({
    alphaTest: wings ? 0.5 : 0,
    aoMap: wings ? null : pictures.orm,
    map: wings ? pictures.wing : pictures.colour,
    metalness: 0,
    normalMap: wings ? pictures.wingNormal : pictures.normal,
    roughness: 1,
    roughnessMap: wings ? pictures.wingOrm : pictures.orm,
    side: wings ? DoubleSide : 0,
  });
  look.onBeforeCompile = (shader) => {
    slips(shader, clock, 0);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>${whole}`)
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>${coming}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `
float slipped = texture2D(roughnessMap, vRoughnessMapUv).b;
float turnOf = pow(max(0.5 + 0.5 * sin(time * 2.6 + glitchBit(floor(vRest * 47.0)) * 30.0), 0.0), 3.0);
totalEmissiveRadiance += diffuseColor.rgb * slipped * (0.3 + 1.0 * turnOf + 0.9 * glitch);
totalEmissiveRadiance += mix(vec3(0.05, 0.9, 1.0), vec3(1.0, 0.2, 0.75), step(0.5, glitchBit(square + 9.0))) * edgeOf * 1.25;
${wings ? "totalEmissiveRadiance += diffuseColor.rgb * 0.16;" : ""}`,
      );
  };
  return look;
}

// It again in one colour, a little to one side: only seen while it glitches.
export function glitchyGhost(
  clock: GlitchyClock,
  colour: string,
  aside: number,
): MeshBasicMaterial {
  const look = new MeshBasicMaterial({
    blending: AdditiveBlending,
    color: new Color(colour),
    depthWrite: false,
    transparent: true,
  });
  look.onBeforeCompile = (shader) => {
    slips(shader, clock, aside);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>${whole}`)
      .replace(
        "#include <opaque_fragment>",
        `${coming}\ndiffuseColor.a = 0.5 * glitch * (0.6 + 0.4 * edgeOf) * step(0.25, fract(vRest.y * 60.0 + time * 3.0));\noutgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>`,
      );
  };
  return look;
}

export function glitchyEye(
  pictures: GlitchyPictures,
  clock: GlitchyClock,
): MeshStandardMaterial {
  const look = new MeshStandardMaterial({
    envMapIntensity: 0.3,
    map: pictures.eye,
    roughness: 0.14,
  });
  look.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, clock);
    // The picture's own see-through part is only how much each place glows.
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float glitch;")
      .replace(
        "#include <map_fragment>",
        "diffuseColor.rgb *= texture2D(map, vMapUv).rgb;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "vec4 irisOf = texture2D(map, vMapUv);\ntotalEmissiveRadiance += irisOf.rgb * (0.10 + irisOf.a * (0.45 + 0.5 * glitch));",
      );
  };
  return look;
}
