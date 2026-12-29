import { DoubleSide, MeshStandardMaterial } from "three";

// Whatever is hard or sewn that somebody wears or carries (a hat, a chain, a guitar), as the real thing: gold and chrome that mirror the room,
// lamps that glow, and cloth with a little tooth, all told by what each corner says of itself.
let made: MeshStandardMaterial | null = null;
export function piecesOf(): MeshStandardMaterial {
  if (made !== null) return made;
  const material = new MeshStandardMaterial({
    envMapIntensity: 1.5,
    roughness: 0.7,
    side: DoubleSide,
    vertexColors: true,
  });
  material.customProgramCacheKey = () => "ww3-real-pieces";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float metal;\nattribute float shine;\nvarying vec2 vFinish;\nvarying vec3 vRest;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFinish = vec2(metal, shine);\nvRest = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec2 vFinish;
varying vec3 vRest;
float grain_(vec3 p) { return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }`,
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.86 + 0.14 * grain_(vRest * 900.0), 1.0, max(vFinish.x, vFinish.y));",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(0.72, 0.24, vFinish.x);",
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "float metalnessFactor = smoothstep(0.2, 0.7, vFinish.x);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFinish.y * 1.4;",
      );
  };
  made = material;
  return material;
}
