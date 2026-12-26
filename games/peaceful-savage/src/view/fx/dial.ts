import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  DoubleSide,
  Mesh,
  ShaderMaterial,
} from "three";

import { clock } from "../matter.ts";
import { crackle } from "./energy.ts";

// A dial of light: rings within rings, each turning its own way, some ticked like a clock, some written round with small signs, some
// broken into arcs; a hand of light sweeps over it, and circuits run between the rings. It is worked out where it is looked at, so it is
// as fine close to as far off. No two seeds are alike.
export interface Dial {
  readonly mesh: Mesh<CircleGeometry, ShaderMaterial>;
  // How far it has opened out from its middle, and how bright it is (each 0 to 1).
  show(open: number, bright: number): void;
}

export function createDial(
  radius: number,
  seed: number,
  colours: readonly [string, string],
): Dial {
  const uniforms = {
    bright: { value: 1 },
    first: { value: new Color(colours[0]) },
    open: { value: 1 },
    savageClock: clock,
    second: { value: new Color(colours[1]) },
    seed: { value: seed },
  };
  const mesh = new Mesh(
    new CircleGeometry(radius, 48),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `
varying vec2 vAt; varying float vFar; uniform vec3 first; uniform vec3 second; uniform float seed; uniform float open; uniform float bright; uniform float savageClock;
${crackle}
float edge_(float d, float w) { float f = fwidth(d) + 1e-5; return 1.0 - smoothstep(w, w + f * 1.5, abs(d)); }
void main() {
  float r = length(vAt); if (r > open) discard;
  float a = atan(vAt.y, vAt.x) / 6.2832 + 0.5; float t = savageClock;
  vec3 light = vec3(0.0);
  for (int k = 0; k < 7; k += 1) {
    float f = float(k); float n = h1_(seed + f * 3.1); float m = h1_(seed + f * 5.7 + 1.0);
    float at = 0.2 + f * 0.125; float turn = a + t * (0.012 + 0.05 * n) * (mod(f, 2.0) < 0.5 ? 1.0 : -1.0);
    vec3 ink = mix(first, second, m);
    float ring = edge_(r - at, 0.0035);
    float kind = floor(n * 4.0);
    if (kind < 1.0) { float parts = 40.0 + floor(m * 5.0) * 12.0; float tick = edge_(fract(turn * parts) - 0.5, 0.09); float tall = mod(floor(turn * parts), 5.0) < 0.5 ? 0.036 : 0.02;
      ring = max(ring, tick * step(at, r) * step(r, at + tall)); }
    else if (kind < 2.0) { float parts = 3.0 + floor(m * 4.0); float gap = step(0.16, fract(turn * parts)); ring = max(ring * gap, edge_(r - at - 0.02, 0.009) * gap * 0.8); }
    else if (kind < 3.0) {
      // Small signs written round it: each a few strokes on a three by four grid.
      float many = 34.0 + floor(m * 20.0); vec2 cell = vec2(fract(turn * many), (r - at) / 0.05); float id = floor(mod(turn, 1.0) * many);
      if (cell.y > 0.0 && cell.y < 1.0) { vec2 g = vec2(cell.x * 4.0, cell.y * 4.0); vec2 c = floor(g); float on = step(0.45, h2_(c + id * 7.3 + seed)) * step(0.5, c.x) * step(c.x, 2.5);
        vec2 q = abs(fract(g) - 0.5); ring = max(ring, on * step(max(q.x, q.y), 0.36) * 0.75); }
    } else { float dots = 24.0 + floor(m * 12.0); vec2 q = vec2((fract(turn * dots) - 0.5) / dots * 6.2832 * at, r - at - 0.018); ring = max(ring, edge_(length(q), 0.0065)); }
    light += ink * ring * (0.45 + 0.55 * n2_(vec2(turn * 9.0 + t * 0.5, f)));
  }
  // Circuits from ring to ring, with a current in them.
  float ways = 12.0; float s = a * ways + 0.06 * step(0.55, r); float lane = edge_((fract(s) - 0.5) * r * 6.2832 / ways, 0.004) * step(0.2, r) * step(h1_(floor(s) + seed), 0.55);
  light += second * lane * (0.16 + 1.5 * pow(0.5 + 0.5 * sin(r * 26.0 - t * 5.0 + floor(s) * 2.0), 10.0));
  float sweep = fract(a - t * 0.11 + seed); light += first * pow(sweep, 9.0) * 0.32 * (1.0 - r);
  light += first * exp(-abs(open - r) * 26.0) * 0.8 * step(open, 0.995);
  light += second * 0.045 * (1.0 - r) + first * exp(-r * r * 60.0) * 0.5;
  gl_FragColor = vec4(light * bright * smoothstep(0.3, 1.0, vFar), 1.0);
  #include <colorspace_fragment>
}`,
      side: DoubleSide,
      transparent: true,
      uniforms,
      vertexShader: `varying vec2 vAt; varying float vFar;
void main() { vAt = (uv - 0.5) * 2.0; vec4 at = modelViewMatrix * vec4(position, 1.0); vFar = -at.z; gl_Position = projectionMatrix * at; }`,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.name = "dial";
  return {
    mesh,
    show(open, bright) {
      uniforms.open.value = Math.max(0, Math.min(1, open));
      uniforms.bright.value = bright;
      mesh.visible = open > 0.01 && bright > 0.01;
    },
  };
}
