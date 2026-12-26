import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  type Vector3,
} from "three";

import { treasureClock } from "../treasures/looks.ts";

// Live electricity: thin white-blue strokes that jump from place to place, jagged, forking, never the same twice, each lit for a few
// hundredths of a second and then somewhere else. All of them are one mesh, bent in its shader.
export interface Arc {
  readonly from: Vector3;
  readonly to: Vector3;
  // How far off the straight it wanders (metres), and how much of the time it is lit (0 to 1).
  readonly wild: number;
  readonly often: number;
}

const steps = 18;

export function arcs(
  all: readonly Arc[],
  colour = "0.45, 0.72, 1.0",
  // How thick they are against the machines' own.
  thick = 1,
): Mesh {
  const at: number[] = [];
  const to: number[] = [];
  const own: number[] = [];
  const more: number[] = [];
  const index: number[] = [];
  all.forEach((arc, k) => {
    // Each has a thin twin that leaves it part of the way along.
    for (const fork of [0, 1]) {
      const first = at.length / 3;
      for (let j = 0; j <= steps; j += 1)
        for (const side of [-1, 1]) {
          at.push(arc.from.x, arc.from.y, arc.from.z);
          to.push(arc.to.x, arc.to.y, arc.to.z);
          own.push(j / steps, side, k * 3.17 + 1);
          more.push(arc.wild, arc.often, fork);
          if (j === steps || side === 1) continue;
          const n = first + j * 2;
          index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
        }
    }
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("reach", new Float32BufferAttribute(to, 3));
  shape.setAttribute("own", new Float32BufferAttribute(own, 3));
  shape.setAttribute("more", new Float32BufferAttribute(more, 3));
  shape.setIndex(index);
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `
varying float vAcross; varying float vLit; varying float vFork;
void main() {
  float core = exp(-vAcross * vAcross * 26.0);
  float air = exp(-vAcross * vAcross * 3.2);
  vec3 light = vec3(1.0) * core * 1.5 + vec3(${colour}) * air * 0.55;
  gl_FragColor = vec4(light * vLit * (vFork > 0.5 ? 0.5 : 1.0), 1.0);
}`,
      side: DoubleSide,
      transparent: true,
      uniforms: { clock: treasureClock },
      vertexShader: `
attribute vec3 reach; attribute vec3 own; attribute vec3 more;
uniform float clock;
varying float vAcross; varying float vLit; varying float vFork;
float roll(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float jag(float t, float n) { float a = floor(t); float f = t - a; return mix(roll(a + n), roll(a + 1.0 + n), f) * 2.0 - 1.0; }
vec3 along(float t, vec3 x, vec3 y, float n) {
  float hold = min(1.0, 5.0 * min(t, 1.0 - t));
  float w = more.x * hold;
  return mix(position, reach, t)
    + x * w * (jag(t * 4.0, n) + 0.5 * jag(t * 9.0, n + 31.0) + 0.28 * jag(t * 18.0, n + 57.0))
    + y * w * (jag(t * 4.0, n + 11.0) + 0.5 * jag(t * 9.0, n + 43.0) + 0.28 * jag(t * 18.0, n + 71.0));
}
void main() {
  // A new stroke every so often; lit or not; it flickers while it is.
  float beat = floor(clock * (9.0 + 5.0 * roll(own.z)) + own.z * 7.0);
  float n = beat * 13.7 + own.z;
  vLit = step(1.0 - more.y, roll(n + 3.0)) * (0.55 + 0.45 * roll(floor(clock * 60.0) + own.z));
  vFork = more.z;
  vec3 way = normalize(reach - position + vec3(1e-5));
  vec3 x = normalize(cross(way, abs(way.y) > 0.8 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
  vec3 y = cross(way, x);
  float t = own.x;
  vec3 at = along(t, x, y, n);
  vec3 next = along(min(1.0, t + 0.03), x, y, n);
  if (vFork > 0.5) {
    float from = 0.2 + 0.4 * roll(n + 9.0);
    vec3 root = along(from, x, y, n);
    float far = length(reach - position) * (0.18 + 0.25 * roll(n + 5.0));
    vec3 off = normalize(way * 0.8 + x * jag(1.5, n + 77.0) + y * jag(2.5, n + 99.0));
    at = root + off * far * t + (x * jag(t * 7.0, n + 131.0) + y * jag(t * 7.0, n + 151.0)) * more.x * 0.45 * t;
    next = at + off * 0.05;
  }
  vec4 eye = modelViewMatrix * vec4(at, 1.0);
  vec4 on = modelViewMatrix * vec4(next, 1.0);
  vec2 run = on.xy - eye.xy;
  run = length(run) > 1e-5 ? normalize(run) : vec2(1.0, 0.0);
  float thick = ${thick.toFixed(2)} * (vFork > 0.5 ? 0.03 : 0.055) * (vLit > 0.0 ? 1.0 : 0.0) * (1.0 - 0.5 * t * vFork);
  eye.xy += vec2(-run.y, run.x) * own.y * thick * (1.0 + 0.03 * -eye.z);
  vAcross = own.y;
  gl_Position = projectionMatrix * eye;
}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 11;
  return mesh;
}

// Whether something sparks just now: the same answer all through a hundredth or so of a second, for the light it throws.
export function sparking(time: number, seed: number, often: number): number {
  const roll =
    Math.sin((Math.floor(time * 11) + seed * 17) * 91.3458) * 47453.5453;
  const lit = roll - Math.floor(roll) > 1 - often;
  return lit ? 0.6 + 0.4 * Math.abs(Math.sin(time * 90 + seed)) : 0;
}
