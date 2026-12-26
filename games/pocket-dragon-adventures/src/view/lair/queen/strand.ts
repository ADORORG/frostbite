import {
  MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms as Shader,
} from "three";

import { treasureClock } from "../../treasures/looks.ts";

// Strands lit as fine cylinders: the light finds their backs and their edges, and runs along them.
export function strandLook(
  width: number,
  bounce: { value: number },
): MeshStandardMaterial {
  const look = new MeshStandardMaterial({ roughness: 0.42, side: 2 });
  look.customProgramCacheKey = () => "queen hair";
  look.onBeforeCompile = (shader: Shader) => {
    Object.assign(shader.uniforms, {
      bounce,
      thick: { value: width },
      treasureTime: treasureClock,
    });
    shader.vertexShader =
      `attribute vec4 lock;\nuniform float thick;\nuniform float bounce;\nuniform float treasureTime;\nvarying vec3 vAlong;\nvarying vec3 vAcross;\nvarying vec2 vStrand;\nvarying vec4 vLock;\nvarying vec3 vPlace;\n${shader.vertexShader}`
        .replace(
          "#include <begin_vertex>",
          `vec3 transformed = position;
  float free_ = uv.y * uv.y;
  transformed.x += (sin(treasureTime * 2.1 + lock.w * 40.0) * 0.0016 + bounce * 0.006 * sin(lock.w * 60.0)) * free_;
  transformed.z += (cos(treasureTime * 1.7 + lock.w * 31.0) * 0.0016 + bounce * 0.008) * free_;`,
        )
        .replace(
          "#include <project_vertex>",
          `vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(transformed, 1.0);
  vPlace = (instanceMatrix * vec4(transformed, 1.0)).xyz;
  vAlong = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal + vec3(0.0, 1e-6, 0.0));
  vAcross = normalize(cross(vAlong, -normalize(mvPosition.xyz)) + vec3(1e-6, 0.0, 0.0));
  vStrand = uv;
  vLock = lock;
  mvPosition.xyz += vAcross * uv.x * thick * (1.0 - 0.72 * smoothstep(0.75, 1.0, uv.y));
  gl_Position = projectionMatrix * mvPosition;`,
        );
    shader.fragmentShader =
      `varying vec3 vAlong;\nvarying vec3 vAcross;\nvarying vec2 vStrand;\nvarying vec4 vLock;\nvarying vec3 vPlace;\nuniform float treasureTime;\n${shader.fragmentShader}`
        .replace(
          "#include <normal_fragment_begin>",
          `vec3 toEye = normalize(vViewPosition);
  vec3 back_ = normalize(toEye - vAlong * dot(toEye, vAlong) + vec3(0.0, 0.0, 1e-5));
  vec3 normal = normalize(back_ * sqrt(max(0.05, 1.0 - vStrand.x * vStrand.x)) + normalize(vAcross + vec3(1e-6, 0.0, 0.0)) * vStrand.x);
  vec3 nonPerturbedNormal = normal;`,
        )
        .replace(
          "#include <color_fragment>",
          `// Dark at the roots and deep in the crest, warmer and lighter at the ends.
  float out_ = vLock.x;
  vec3 dark_ = vec3(0.012, 0.006, 0.005);
  vec3 warm_ = mix(vec3(0.034, 0.013, 0.009), vec3(0.105, 0.034, 0.020), vLock.y * vLock.y);
  diffuseColor.rgb = mix(dark_, warm_, out_ * (0.35 + 0.65 * vStrand.y));
  float sky_ = vLock.z;`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
  vec3 nebula = mix(vec3(0.16, 0.05, 0.62), vec3(0.75, 0.10, 0.55), 0.5 + 0.5 * sin(vPlace.y * 38.0 + vPlace.z * 21.0 + treasureTime * 0.3));
  nebula = mix(nebula, vec3(0.05, 0.38, 0.85), smoothstep(0.35, 0.9, 0.5 + 0.5 * sin(vPlace.z * 44.0 - vPlace.x * 30.0 + treasureTime * 0.21)));
  totalEmissiveRadiance += nebula * sky_ * (0.05 + 0.30 * pow(max(0.0, 1.0 - abs(vStrand.x)), 1.5)) * (0.5 + 0.5 * vStrand.y);
  // Light coming through the ends of it.
  totalEmissiveRadiance += diffuseColor.rgb * out_ * 0.35;`,
        );
  };
  return look;
}
