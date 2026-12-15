import {
  MeshStandardMaterial,
  SkinnedMesh,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { addFur, type Coat, tigerCoat } from "./skins.ts";

// Fur with depth: over the painted skin, a stack of thin shells of the same fur, each grown a little further out along the skin than the
// one below, drawn only where a strand passes through it. Strands stand on a jittered grid fixed to the body at rest (so they ride every
// bend of it), each its own length, thinning to a point; they are darker near the skin where light hardly reaches and droop a little
// under their own weight. Pale fur (the cheeks, the chin's tuft, the chest and belly) grows longest and fluffiest; round the mouth it is
// kept short, so the smile stays clear. Each shell is the same
// skinned mesh bound to the same skeleton, so the fur moves exactly as the body does.
export interface FurShells {
  readonly meshes: readonly SkinnedMesh[];
  readonly dispose: () => void;
}

// How many shells for each level of detail (none on the plainest), and how long the fur is (model metres; pale fur grows longer).
export const shellsFor = (detail: number): number =>
  detail >= 2 ? 12 : detail === 1 ? 6 : 0;
const furLength = 0.0105;
const strandsPerMetre = 250;

function addShell(
  shader: WebGLProgramParametersWithUniforms,
  level: number,
): void {
  shader.uniforms.shellLevel = { value: level };
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>\nuniform float shellLevel;`,
    )
    .replace(
      "#include <skinning_vertex>",
      `#include <skinning_vertex>
vec3 shellMouth = (position - vec3(0.0, 0.428, 0.385)) / vec3(0.085, 0.022, 0.06);
float shellLength = ${String(furLength)} * (1.0 + 1.5 * smoothstep(0.3, 0.8, paintB.x)) * (1.0 - 0.6 * clamp(paintB.y, 0.0, 1.0))
  * (1.0 - 0.9 * exp(-dot(shellMouth, shellMouth)));
transformed += normalize(objectNormal) * shellLength * shellLevel;
transformed.y -= shellLength * shellLevel * shellLevel * 0.45;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>\nuniform float shellLevel;`,
    )
    .replace(
      "vec4 diffuseColor = vec4(furColour, opacity);",
      `vec3 strandCell = vRest * ${String(strandsPerMetre)}.0;
vec3 strandId = floor(strandCell);
vec3 strandJitter = vec3(beastHash(strandId), beastHash(strandId + 3.1), beastHash(strandId + 7.7)) - 0.5;
float strandLength = 0.4 + 0.6 * beastHash(strandId + 11.0);
float strandAway = length(fract(strandCell) - 0.5 - strandJitter * 0.5);
if (shellLevel > strandLength || strandAway > 0.62 * (1.0 - shellLevel / strandLength)) discard;
furColour *= mix(0.72, 1.08, shellLevel);
vec4 diffuseColor = vec4(furColour, opacity);`,
    );
}

// Grows shells over a fur mesh, as its siblings (so they share its place, skeleton and bind pose).
export function growFur(
  fur: SkinnedMesh,
  count: number,
  coat: Coat = tigerCoat,
): FurShells {
  const meshes: SkinnedMesh[] = [];
  const materials: MeshStandardMaterial[] = [];
  for (let i = 1; i <= count; i += 1) {
    const level = i / count;
    const material = new MeshStandardMaterial({ roughness: 0.82 });
    material.onBeforeCompile = (shader) => {
      addFur(shader, coat, 0);
      addShell(shader, level);
    };
    material.customProgramCacheKey = () => `beast-shell-${String(level)}`;
    const shell = new SkinnedMesh(fur.geometry, material);
    shell.name = "FurShell";
    shell.position.copy(fur.position);
    shell.quaternion.copy(fur.quaternion);
    shell.scale.copy(fur.scale);
    shell.bind(fur.skeleton, fur.bindMatrix);
    shell.frustumCulled = false;
    shell.castShadow = false;
    shell.receiveShadow = true;
    shell.renderOrder = i;
    fur.parent?.add(shell);
    meshes.push(shell);
    materials.push(material);
  }
  return {
    dispose: () => {
      for (const material of materials) material.dispose();
    },
    meshes,
  };
}
