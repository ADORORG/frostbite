import {
  Color,
  DoubleSide,
  type Material,
  MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms,
} from "three";

import type { ElderPictures } from "./load.ts";

// How the ancient dragon is drawn: old hide with moss in its creases and, in the breaks in it, the light of every egg it was made from, the
// colours running along them; wings so thin the light comes through; eyes gone cloudy that burn all the same; a beard and a mane that hang
// and swing; and claws dark at the root.
export interface ElderClock {
  readonly time: { value: number };
  // How freshly made it is: 1 still all light, 0 cooled to hide and horn.
  readonly heat: { value: number };
  // How strongly the light in it burns.
  readonly light: { value: number };
  // How hard what hangs from it is swung (the head's own moving), and how far its breath stirs it.
  readonly swing: { value: number };
}
export const elderClock = (): ElderClock => ({
  heat: { value: 0 },
  light: { value: 1 },
  swing: { value: 0 },
  time: { value: 0 },
});

const running = `
varying vec3 vElder; uniform float time; uniform float heat; uniform float light;
// Every colour the eggs had, running along it.
vec3 elderNeon(float a) {
  a = fract(a) * 5.0;
  vec3 c0 = vec3(0.05, 0.95, 0.80), c1 = vec3(0.16, 0.42, 1.0), c2 = vec3(0.66, 0.16, 1.0), c3 = vec3(1.0, 0.13, 0.52), c4 = vec3(0.42, 1.0, 0.12);
  return a < 1.0 ? mix(c0, c1, a) : a < 2.0 ? mix(c1, c2, a - 1.0) : a < 3.0 ? mix(c2, c3, a - 2.0) : a < 4.0 ? mix(c3, c4, a - 3.0) : mix(c4, c0, a - 4.0);
}`;

function lit(
  shader: WebGLProgramParametersWithUniforms,
  clock: ElderClock,
  strength: number,
): void {
  Object.assign(shader.uniforms, clock);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vElder;")
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvElder = position;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>${running}`)
    .replace(
      "#include <emissivemap_fragment>",
      `
float elderVein = texture2D(roughnessMap, vRoughnessMapUv).b;
float elderRun = 0.45 + 0.55 * pow(abs(0.5 + 0.5 * sin(vElder.y * 2.6 + vElder.z * 1.9 - time * 2.1)), 2.0);
vec3 elderHue = elderNeon(vElder.y * 0.11 + vElder.z * 0.07 + vElder.x * 0.05 - time * 0.035);
totalEmissiveRadiance += elderHue * elderVein * elderRun * light * ${strength.toFixed(2)};
// New made, it is light all through, and goes out from the paws up.
float elderCool = smoothstep((1.0 - heat) * 10.0 - 1.4, (1.0 - heat) * 10.0 + 0.2, vElder.y) * step(0.001, heat);
totalEmissiveRadiance += mix(vec3(1.0, 0.93, 0.80), elderHue, 0.6) * elderCool * 0.75;`,
    );
}

export function hideLook(
  pictures: ElderPictures,
  clock: ElderClock,
): MeshStandardMaterial {
  const look = new MeshStandardMaterial({
    aoMap: pictures.orm,
    aoMapIntensity: 0.9,
    map: pictures.colour,
    metalness: 0,
    normalMap: pictures.normal,
    roughness: 1,
    roughnessMap: pictures.orm,
  });
  look.normalScale.set(1.15, 1.15);
  look.onBeforeCompile = (shader) => {
    lit(shader, clock, 1.5);
  };
  return look;
}

export function wingLook(
  pictures: ElderPictures,
  clock: ElderClock,
): MeshStandardMaterial {
  const look = new MeshStandardMaterial({
    alphaTest: 0.5,
    map: pictures.wing,
    metalness: 0,
    normalMap: pictures.wingNormal,
    roughness: 1,
    roughnessMap: pictures.wingOrm,
    side: DoubleSide,
  });
  look.onBeforeCompile = (shader) => {
    lit(shader, clock, 0.34);
    // The light behind it comes through its skin.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "outgoingLight += diffuseColor.rgb * vec3(1.0, 0.55, 0.42) * 0.16 * step(vRoughnessMapUv.y, 0.8);\n#include <opaque_fragment>",
    );
  };
  return look;
}

// Dark at the root, worn pale at the tip (`uv.y` runs from one to the other).
export function clawLook(): MeshStandardMaterial {
  const look = new MeshStandardMaterial({
    color: new Color("#cbb98e"),
    roughness: 0.42,
  });
  look.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vClaw;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvClaw = uv;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vClaw;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nfloat grain = 0.86 + 0.14 * sin(vClaw.x * 70.0 + sin(vClaw.y * 9.0) * 3.0);\ndiffuseColor.rgb = mix(vec3(0.045, 0.035, 0.022), diffuseColor.rgb, smoothstep(0.05, 0.75, vClaw.y)) * grain;",
      );
  };
  return look;
}

export function eyeLook(
  pictures: ElderPictures,
  clock: ElderClock,
): MeshStandardMaterial {
  const look = new MeshStandardMaterial({
    map: pictures.eye,
    roughness: 0.12,
    transparent: false,
  });
  look.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, clock);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>${running.replace("varying vec3 vElder;", "")}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        "vec4 iris = texture2D(map, vMapUv);\ntotalEmissiveRadiance += (iris.rgb * vec3(1.0, 0.52, 0.12) * 0.34 + elderNeon(time * 0.05) * 0.05) * iris.a * light;",
      );
    // The picture's own see-through part is only how much each place glows.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      "diffuseColor.rgb *= texture2D(map, vMapUv).rgb;",
    );
  };
  return look;
}

// What hangs from it: `uv.y` runs down each strand; it swings with the head, and never quite stops.
export function hangingLook(
  pictures: ElderPictures,
  clock: ElderClock,
  colour: string,
  cards: boolean,
): Material {
  const look = new MeshStandardMaterial({
    alphaTest: cards ? 0.3 : 0,
    color: new Color(colour),
    map: cards ? pictures.strand : null,
    roughness: 0.78,
    side: cards ? DoubleSide : 0,
  });
  look.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, clock);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float time; uniform float swing; attribute vec3 hang;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
float down = hang.x * hang.x;
transformed.x += down * hang.y * (0.16 * sin(time * 0.9 + hang.z * 6.0) + 0.06 * sin(time * 2.3 + hang.z * 17.0) + swing);
transformed.z += down * hang.y * (0.12 * sin(time * 0.7 + hang.z * 9.0 + 1.0));`,
      );
  };
  return look;
}
