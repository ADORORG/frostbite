import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";

import { clock } from "../matter.ts";
import { crackle } from "./energy.ts";

// Lightning: arcs that leap from one place to another, never the same way twice. Each is a ribbon turned to the eye, thrown off its line
// by three sizes of jag that are drawn afresh a dozen times a second, forking once on the way.
export interface Bolts {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  // Where an arc leaps from and to, and how strongly (0 is none).
  set(which: number, from: Vector3, to: Vector3, strength: number): void;
}

const steps = 22;

export function createBolts(
  count: number,
  look: { readonly edge: string; readonly wide?: number },
): Bolts {
  const at: number[] = [];
  const own: number[] = [];
  const index: number[] = [];
  // Two ribbons to an arc: the arc itself, and the fork that leaves it part of the way along.
  for (let bolt = 0; bolt < count; bolt += 1)
    for (const fork of [0, 1]) {
      const first = at.length / 3;
      for (let k = 0; k <= steps; k += 1)
        for (const side of [-1, 1]) {
          at.push(k / steps, side, fork);
          own.push(bolt);
        }
      for (let k = 0; k < steps; k += 1) {
        const a = first + k * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("own", new Float32BufferAttribute(own, 1));
  shape.setIndex(index);
  const from = Array.from({ length: count }, () => new Vector3());
  const to = Array.from({ length: count }, () => new Vector3());
  const strength = Array.from({ length: count }, () => 0);
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `
varying float vSide; varying float vWay; varying float vLit; uniform vec3 edge;
void main() {
  float d = abs(vSide);
  float heart = exp(-d * d * 60.0); float glow = exp(-d * 4.2) * (1.0 - d);
  gl_FragColor = vec4((vec3(1.0, 0.98, 0.95) * heart * 1.5 + edge * glow * 0.9) * vLit, 1.0);
  #include <colorspace_fragment>
}`,
      side: 2,
      transparent: true,
      uniforms: {
        edge: { value: new Color(look.edge) },
        from: { value: from },
        savageClock: clock,
        strength: { value: strength },
        to: { value: to },
        wide: { value: look.wide ?? 0.03 },
      },
      vertexShader: `
attribute float own; uniform vec3 from[${String(count)}]; uniform vec3 to[${String(count)}]; uniform float strength[${String(count)}]; uniform float savageClock; uniform float wide;
varying float vSide; varying float vWay; varying float vLit;
${crackle}
float jag_(float t, float s) { return (n2_(vec2(t * 4.0, s)) - 0.5) * 0.5 + (n2_(vec2(t * 11.0, s + 5.0)) - 0.5) * 0.26 + (n2_(vec2(t * 27.0, s + 9.0)) - 0.5) * 0.12; }
vec3 path_(float t, int b, float beat) {
  vec3 a = from[b]; vec3 c = to[b]; vec3 way = c - a; float long_ = length(way) + 1e-4;
  vec3 u = normalize(cross(way, vec3(0.31, 1.0, 0.17)) + vec3(1e-4)); vec3 v = normalize(cross(way, u));
  float hold = sin(3.14159 * clamp(t, 0.0, 1.0)); float s = beat * 3.7 + own * 19.0;
  return a + way * t + (u * jag_(t, s) + v * jag_(t, s + 40.0)) * long_ * hold * 0.9;
}
void main() {
  int b = int(own + 0.5); float t = position.x; float beat = floor(savageClock * 13.0 + own * 0.37);
  float fork = position.z; float leaves = 0.25 + 0.4 * h1_(beat + own * 7.0);
  vec3 at = path_(t, b, beat); vec3 next = path_(t + 0.02, b, beat);
  if (fork > 0.5) {
    vec3 root = path_(leaves, b, beat); vec3 way = to[b] - from[b];
    vec3 off = (vec3(h1_(beat + 1.0), h1_(beat + 2.0), h1_(beat + 3.0)) - 0.5) * length(way) * 0.8 + way * 0.16;
    vec3 wobble = vec3(jag_(t, beat + 60.0), jag_(t, beat + 70.0), jag_(t, beat + 80.0)) * length(way) * 0.35 * t;
    at = root + off * t + wobble; next = at + off * 0.05 + vec3(1e-4);
  }
  vec4 eye = modelViewMatrix * vec4(at, 1.0); vec4 ahead = modelViewMatrix * vec4(next, 1.0);
  vec3 across = normalize(cross(ahead.xyz - eye.xyz, eye.xyz) + vec3(1e-6));
  float thin = mix(1.0, 0.45 * (1.0 - t), fork);
  float flash = 0.35 + 0.65 * h1_(beat * 1.7 + own * 3.0);
  vSide = position.y; vWay = t; vLit = strength[b] * flash * thin * smoothstep(0.4, 1.2, -eye.z);
  eye.xyz += across * position.y * wide * (0.6 + 0.4 * thin);
  gl_Position = strength[b] <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * eye;
}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.name = "bolts";
  return {
    mesh,
    set(which, a, b, much) {
      from[which]?.copy(a);
      to[which]?.copy(b);
      strength[which] = much;
      mesh.visible = strength.some((one) => one > 0.001);
    },
  };
}
