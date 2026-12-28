import {
  Color,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Quaternion,
  RGBADepthPacking,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { herdOf, type Herd } from "./herd.ts";
import { type TreeKind, treeSpots } from "../../world/greens.ts";
import { heightAt } from "../../world/land.ts";
import { outside } from "../daylight.ts";
import { noiseGlsl, thinning, thinningHead } from "../noise-glsl.ts";
import { treeShape } from "./tree-shapes.ts";

// The island's trees, drawn a kind at a time, moving in the wind: trunks hardly, boughs a little, leaves all the time.

const blown = /* glsl */ `
  attribute vec3 tint; attribute vec2 kind;
  uniform float uTime;
  varying vec3 vTint; varying vec2 vCard; varying float vLeaf;
  vec3 blow(vec3 at, vec3 stands) {
    float gust = sin(uTime * 0.7 + stands.x * 0.05 + stands.z * 0.04) * 0.5 + 0.5;
    float way = uTime * (1.1 + gust * 0.5) + stands.x * 0.31 + stands.z * 0.23;
    at.x += sin(way) * 0.05 * kind.y * (0.6 + gust);
    at.z += cos(way * 0.83) * 0.04 * kind.y * (0.6 + gust);
    if (kind.x > 0.5) at += vec3(sin(uTime * 3.1 + at.x * 4.0 + at.y * 3.0), sin(uTime * 2.7 + at.z * 5.0), cos(uTime * 3.3 + at.y * 4.0)) * 0.02 * (0.5 + gust);
    return at;
  }
`;
const begins = `
  vec3 transformed = blow(position, instanceMatrix[3].xyz);
  vTint = tint; vCard = uv; vLeaf = kind.x;
`;
// A card is a spray of small leaves; a palm's leaf is slit into fingers.
const cut = /* glsl */ `
  if (vLeaf > 2.5) {
    float edge = abs(vCard.x - 0.5) * 2.0;
    if (edge > 0.1 && fract(vCard.y * 22.0 - edge * 2.2) > 0.72 - edge * 0.25) discard;
  } else if (vLeaf > 0.5) {
    vec2 p = vCard * 3.6; vec2 cell = floor(p); float full = 0.0;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 c = cell + vec2(float(i), float(j));
      float a = rnd(c + vLeaf * 71.0) * 6.283;
      vec2 at = c + 0.5 + (vec2(rnd(c + 3.7 + vLeaf), rnd(c + 9.2 + vLeaf)) - 0.5) * 0.7;
      if (distance(at / 3.6, vec2(0.5)) > 0.44) continue;
      vec2 q = p - at; q = vec2(q.x * cos(a) + q.y * sin(a), -q.x * sin(a) + q.y * cos(a));
      full = max(full, 1.0 - smoothstep(0.9, 1.0, length(q / vec2(0.62, 0.3))));
    }
    if (full < 0.5) discard;
  }
`;
const teach = (shader: WebGLProgramParametersWithUniforms): void => {
  shader.uniforms["uTime"] = outside.uTime;
  shader.uniforms["uSun"] = outside.uSun;
  shader.uniforms["uLight"] = outside.uLight;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${blown}`)
    .replace("#include <begin_vertex>", begins);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
       varying vec3 vTint; varying vec2 vCard; varying float vLeaf; uniform vec3 uLight;
       ${noiseGlsl}`,
    )
    .replace("void main() {", `void main() {\n${cut}`);
};

function leafPaint(): MeshStandardMaterial {
  const made = new MeshStandardMaterial({
    metalness: 0,
    roughness: 0.8,
    side: DoubleSide,
  });
  made.onBeforeCompile = (shader) => {
    teach(shader);
    shader.uniforms["uPlayer"] = outside.uPlayer;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${thinningHead}\nvoid main() {${thinning}`)
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= vTint * (0.85 + 0.3 * rnd(floor(vCard * 9.0)));",
      )
      // (A leaf is lit the same on both its faces, and lets some light through.)
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nif (vLeaf > 0.5) normal = normalize(vNormal);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "if (vLeaf > 0.5) totalEmissiveRadiance += diffuseColor.rgb * uLight * 0.07;",
      );
  };
  made.customProgramCacheKey = () => "leaf";
  return made;
}

function leafShadow(): MeshDepthMaterial {
  const made = new MeshDepthMaterial({
    depthPacking: RGBADepthPacking,
    side: DoubleSide,
  });
  made.onBeforeCompile = teach;
  made.customProgramCacheKey = () => "leaf-shadow";
  return made;
}

const kinds: readonly TreeKind[] = ["oak", "blossom", "pine", "palm"];

export function createGreenery(amount: number): {
  readonly group: Group;
  readonly herds: readonly Herd[];
} {
  const herds: Herd[] = [];
  const group = new Group();
  group.name = "greenery";
  const paint = leafPaint();
  const shadow = leafShadow();
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const tint = new Color();
  for (const kind of kinds) {
    const spots = treeSpots.filter((one) => one.kind === kind);
    if (spots.length === 0) continue;
    const mesh = new InstancedMesh(
      treeShape(kind, amount),
      paint,
      spots.length,
    );
    mesh.instanceColor = new InstancedBufferAttribute(
      new Float32Array(spots.length * 3),
      3,
    );
    spots.forEach(({ own, size, x, z }, at) => {
      matrix.compose(
        new Vector3(x, heightAt(x, z) - 0.05, z),
        turn.setFromAxisAngle(up, own * 40),
        new Vector3(size, size * (0.92 + own * 0.22), size),
      );
      mesh.setMatrixAt(at, matrix);
      mesh.setColorAt(
        at,
        tint.setRGB(0.82 + own * 0.32, 0.88 + ((own * 7) % 1) * 0.24, 0.85),
      );
    });
    mesh.customDepthMaterial = shadow;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    herds.push(herdOf(mesh));
  }
  return { group, herds };
}
