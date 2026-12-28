import {
  BufferAttribute,
  type DataTexture,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardMaterial,
  Vector2,
} from "three";

import { sheet } from "../../world/land.ts";
import { scatter } from "../../world/scatter.ts";
import { outside } from "../daylight.ts";

// The grass underfoot: a patch of thousands of blades that goes wherever the player does, each blade always in its own place on the
// island, bending in the wind and pressed aside where somebody walks. Flowers stand in it here and there. None grows on a road, in a
// building or on the sand (the land's own picture says where).

const patch = 34;

export interface Grass {
  readonly mesh: Mesh;
  // Where the middle of the patch is, and who is walking in it.
  near(x: number, z: number): void;
}

export function createGrass(land: DataTexture, many: number): Grass {
  const shape = new InstancedBufferGeometry();
  // A blade: two pieces and a tip, bent as it rises.
  shape.setAttribute(
    "position",
    new BufferAttribute(
      new Float32Array([
        -0.5, 0, 0, 0.5, 0, 0, -0.36, 0.5, 0, 0.36, 0.5, 0, 0, 1, 0,
      ]),
      3,
    ),
  );
  shape.setAttribute(
    "normal",
    new BufferAttribute(
      new Float32Array(15).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  shape.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const spots = new Float32Array(many * 4);
  for (let n = 0; n < many; n += 1)
    spots.set(
      [
        scatter(n, 71) * patch,
        scatter(n, 72) * patch,
        scatter(n, 73),
        scatter(n, 74),
      ],
      n * 4,
    );
  shape.setAttribute("spot", new InstancedBufferAttribute(spots, 4));
  shape.instanceCount = many;
  const middle = { value: new Vector2() };
  const paint = new MeshStandardMaterial({
    metalness: 0,
    roughness: 0.85,
    side: DoubleSide,
  });
  const wide = (sheet.across + 1) * sheet.step;
  const long = (sheet.deep + 1) * sheet.step;
  paint.onBeforeCompile = (shader) => {
    shader.uniforms["uLand"] = { value: land };
    shader.uniforms["uMiddle"] = middle;
    shader.uniforms["uTime"] = outside.uTime;
    shader.uniforms["uLight"] = outside.uLight;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         attribute vec4 spot; uniform sampler2D uLand; uniform vec2 uMiddle; uniform float uTime;
         varying float vUp; varying vec3 vBlade; varying vec4 vPetal;`,
      )
      .replace(
        "#include <begin_vertex>",
        `vec2 corner = uMiddle - ${(patch / 2).toFixed(1)};
         vec2 stands = corner + mod(spot.xy - corner, ${patch.toFixed(1)});
         vec4 here = texture2D(uLand, (stands - vec2(${(sheet.x - sheet.step / 2).toFixed(1)}, ${(sheet.z - sheet.step / 2).toFixed(1)})) / vec2(${wide.toFixed(1)}, ${long.toFixed(1)}));
         float out2 = distance(stands, uMiddle) / ${(patch / 2).toFixed(1)};
         float tall = smoothstep(0.55, 0.95, here.g) * (1.0 - smoothstep(0.72, 1.0, out2)) * (0.2 + 0.3 * spot.z * spot.z);
         // Thicker and longer in drifts.
         float drift = 0.5 + 0.5 * sin(stands.x * 0.35 + 1.0) * sin(stands.y * 0.29 + 2.0);
         tall *= 0.55 + 0.75 * drift;
         float flower = step(0.982, spot.w) * step(0.35, drift);
         tall *= 1.0 + flower * 0.25;
         float a = spot.w * 251.0;
         float gust = sin(uTime * 1.3 + stands.x * 0.28 + stands.y * 0.21) * 0.5 + 0.5;
         float bend = (0.25 + 0.55 * gust + 0.12 * sin(uTime * 5.0 + a)) * tall;
         vec2 aside = stands - uMiddle;
         float trod = 1.0 - smoothstep(0.25, 0.75, length(aside));
         vec3 transformed = vec3(cos(a), 0.0, sin(a)) * position.x * 0.034 * step(0.01, tall);
         float rise = position.y;
         // A flower is a stem, thin as a thread, that opens into a small cup at its top.
         if (flower > 0.5) {
           rise = position.y > 0.4 && position.y < 0.6 ? 0.84 : position.y;
           transformed.xz *= position.y < 0.1 ? 0.25 : 2.1;
         }
         transformed.y = rise * tall * (1.0 - trod * 0.7);
         float lean = rise * rise;
         transformed.xz += vec2(0.8, 0.45) * bend * lean + vec2(sin(a), -cos(a)) * tall * 0.3 * lean + normalize(aside + 1e-4) * trod * tall * lean;
         transformed += vec3(stands.x, here.r - 0.02, stands.y);
         vUp = rise;
         vec3 green = mix(vec3(0.075, 0.15, 0.03), vec3(0.19, 0.27, 0.06), spot.z);
         green = mix(green, vec3(0.34, 0.29, 0.1), step(0.86, fract(spot.w * 37.0)) * 0.8);
         vec3 petal = fract(spot.w * 911.0) < 0.4 ? vec3(0.95, 0.75, 0.15) : fract(spot.w * 911.0) < 0.7 ? vec3(0.9, 0.85, 0.95) : vec3(0.85, 0.2, 0.5);
         vBlade = green; vPetal = vec4(petal, flower);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vUp; varying vec3 vBlade; varying vec4 vPetal; uniform vec3 uLight;",
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nfloat cup = vPetal.a * smoothstep(0.7, 0.76, vUp);\ndiffuseColor.rgb *= mix(vBlade * (0.42 + 0.95 * vUp), vPetal.rgb * 0.62, cup);",
      )
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance += diffuseColor.rgb * uLight * 0.05 * vUp;",
      );
  };
  paint.customProgramCacheKey = () => "grass";
  const mesh = new Mesh(shape, paint);
  mesh.name = "grass";
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return {
    mesh,
    near(x, z) {
      middle.value.set(x, z);
    },
  };
}
