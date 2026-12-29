import {
  Color,
  type BufferGeometry,
  BufferGeometry as Shape,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  type Matrix4,
  MeshStandardMaterial,
  Vector3,
} from "three";

import { clock, fading, type Tone, tools } from "../matter.ts";

// Hair, strand by strand. A lock is a few fine strands wound together into a coil; each strand is a ribbon that always faces the eye and is
// lit as the round thing it stands for, so light runs along the curls as it does on real hair. Thousands of locks are drawn at once, each
// with its own place, size and shade.
export const chance = (n: number): number => {
  const s = Math.sin(n * 127.1 + 74.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface Curl {
  readonly droop: number;
  readonly long: number;
  readonly turns: number;
  readonly wide: number;
}

// One lock, growing along +y and drooping toward +z.
export function ringlet(
  curl: Curl,
  strands: number,
  steps: number,
  seed: number,
): BufferGeometry {
  const at: number[] = [];
  const along: number[] = [];
  const side: number[] = [];
  const index: number[] = [];
  const point = (s: number, t: number, into: Vector3): Vector3 => {
    const own = chance(seed * 7 + s * 3.1);
    const stray = own > 0.72 ? (own - 0.72) * 3 : 0;
    const a =
      (t * curl.turns * (1 + 0.09 * stray) +
        (s / strands) * 0.36 +
        own * 0.05) *
        Math.PI *
        2 +
      0.5 * Math.sin(t * 5.3 + seed) +
      stray * 0.8 * Math.sin(t * 11 + s);
    const r =
      curl.wide *
      (0.35 + 0.8 * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5)) *
      (1 - 0.35 * t * t) *
      (1 + 0.16 * Math.sin(t * 8.3 + seed * 1.7) + 0.2 * (own - 0.5));
    return into.set(
      Math.cos(a) * r + curl.long * 0.08 * Math.sin(t * 4 + seed),
      t * curl.long * (1 - 0.38 * curl.droop * t) + own * 0.0035,
      Math.sin(a) * r + curl.droop * t * t * curl.long * 0.95,
    );
  };
  const here = new Vector3();
  const next = new Vector3();
  for (let s = 0; s < strands; s += 1)
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps;
      point(s, t, here);
      point(s, t + 0.004, next)
        .sub(here)
        .normalize();
      const base = at.length / 3;
      for (const edge of [-1, 1]) {
        at.push(here.x, here.y, here.z);
        along.push(next.x, next.y, next.z);
        side.push(edge, t);
      }
      if (k < steps)
        index.push(base, base + 1, base + 3, base, base + 3, base + 2);
    }
  const shape = new Shape();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("normal", new Float32BufferAttribute(along, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(side, 2));
  shape.setIndex(index);
  return shape;
}

export interface StrandLook {
  // The colour of its ends in the light: its roots and depths are worked out from it.
  readonly colour: string;
  // How far the ends are pulled by the head's own movement (metres).
  readonly pull: { value: Vector3 };
  // How wide a strand is (metres).
  readonly thick: number;
}

// A colour of hair, as light finds it at the ends (black hair is a very dark warm brown).
export const hairTone = (colour: string): Color =>
  new Color(colour).multiplyScalar(1.4);

export function strandLook(look: StrandLook, tone: Tone): MeshStandardMaterial {
  const made = new MeshStandardMaterial({ roughness: 0.42, side: 2 });
  made.customProgramCacheKey = () => "ww3-person-strand";
  made.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      hairHigh: { value: hairTone(look.colour) },
      pull: look.pull,
      uClock: clock,
      uFade: tone.fade ?? { value: 1 },
      thick: { value: look.thick },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute vec4 lock; uniform float thick; uniform vec3 pull; uniform float uClock;
varying vec3 vAlong; varying vec3 vAcross; varying vec2 vStrand; varying vec4 vLock;`,
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position;
  float free_ = uv.y * uv.y;
  transformed.x += sin(uClock * 2.1 + lock.w * 40.0) * 0.0014 * free_;
  transformed.z += cos(uClock * 1.7 + lock.w * 31.0) * 0.0014 * free_;`,
      )
      .replace(
        "#include <project_vertex>",
        `vec4 atHead = instanceMatrix * vec4(transformed, 1.0);
  atHead.xyz += pull * (0.35 + 0.65 * free_) * lock.x;
  vec4 mvPosition = modelViewMatrix * atHead;
  vAlong = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal + vec3(0.0, 1e-6, 0.0));
  vAcross = normalize(cross(vAlong, -normalize(mvPosition.xyz)) + vec3(1e-6, 0.0, 0.0));
  vStrand = uv; vLock = lock;
  // Never finer than the picture can hold: far off, a strand widens rather than breaking up.
  float wide_ = max(thick, -mvPosition.z * 0.0011) * (1.0 - 0.72 * smoothstep(0.75, 1.0, uv.y));
  mvPosition.xyz += vAcross * uv.x * wide_;
  gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vAlong; varying vec3 vAcross; varying vec2 vStrand; varying vec4 vLock;
uniform float uClock; uniform float uFade; uniform vec3 hairHigh;`,
      )
      .replace("void main() {", `${tools}\nvoid main() {`)
      .replace(
        "#include <normal_fragment_begin>",
        `vec3 toEye = normalize(vViewPosition);
  vec3 back_ = normalize(toEye - vAlong * dot(toEye, vAlong) + vec3(0.0, 0.0, 1e-5));
  vec3 normal = normalize(back_ * sqrt(max(0.05, 1.0 - vStrand.x * vStrand.x)) + normalize(vAcross + vec3(1e-6, 0.0, 0.0)) * vStrand.x);
  vec3 nonPerturbedNormal = normal;`,
      )
      .replace(
        "#include <color_fragment>",
        `${fading}
  // Dark at the roots and deep in the hair, warmer and lighter at the ends.
  float out_ = vLock.x;
  vec3 warm_ = hairHigh * mix(0.32, 1.0, vLock.y * vLock.y);
  diffuseColor.rgb = mix(hairHigh * 0.1, warm_, out_ * (0.35 + 0.65 * vStrand.y));`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * out_ * 0.35;`,
      );
  };
  return made;
}

export interface Lock {
  readonly matrix: Matrix4;
  // How far out in the hair it stands (0 deep to 1), its shade, one kept for later, and a chance of its own.
  readonly own: readonly [number, number, number, number];
}

// Draws every lock, shared out among the shapes of curl.
export function drawLocks(
  curls: readonly BufferGeometry[],
  look: MeshStandardMaterial,
  locks: readonly Lock[],
): readonly InstancedMesh[] {
  return curls.map((curl, c) => {
    const mine = locks.filter((_, i) => i % curls.length === c);
    const mesh = new InstancedMesh(
      curl.clone(),
      look,
      Math.max(1, mine.length),
    );
    const own = new Float32Array(Math.max(1, mine.length) * 4);
    mine.forEach((lock, i) => {
      mesh.setMatrixAt(i, lock.matrix);
      own.set(lock.own, i * 4);
    });
    mesh.geometry.setAttribute("lock", new InstancedBufferAttribute(own, 4));
    mesh.frustumCulled = false;
    mesh.name = "locks";
    return mesh;
  });
}
