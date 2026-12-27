import { BackSide, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from "three";

import { treasureClock } from "../treasures/looks.ts";

// The sky of the last flight: night, with its stars and its moon behind the tower, and in the north the morning coming up as they fly into
// it: a red line, then gold, then the sun itself, and long clouds lit from under.
export interface Dawn {
  readonly sky: Mesh;
  // How far on the morning is (0 night, 1 the sun well up).
  readonly morning: { value: number };
}
export const moonWay = new Vector3(-0.36, 0.42, 0.83).normalize();

export function buildDawn(): Dawn {
  const morning = { value: 0 };
  const sky = new Mesh(
    new SphereGeometry(400, 40, 24),
    new ShaderMaterial({
      depthWrite: false,
      fog: false,
      fragmentShader: `
varying vec3 vWay; uniform float clock; uniform float morning; uniform vec3 moon;
float bit(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float soft(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bit(i), bit(i + vec3(1, 0, 0)), f.x), mix(bit(i + vec3(0, 1, 0)), bit(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(bit(i + vec3(0, 0, 1)), bit(i + vec3(1, 0, 1)), f.x), mix(bit(i + vec3(0, 1, 1)), bit(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float many(vec3 p) { float s = 0.0; float a = 0.5; for (int k = 0; k < 4; k += 1) { s += a * soft(p); p = p * 2.1 + 9.1; a *= 0.5; } return s; }
void main() {
  vec3 w = normalize(vWay);
  float up = max(w.y, 0.0);
  vec3 night = mix(vec3(0.075, 0.030, 0.140), vec3(0.008, 0.010, 0.036), smoothstep(0.0, 0.55, up));
  float north = 0.5 - 0.5 * w.z / max(0.001, length(w.xz));
  float near = pow(max(north, 0.0), 2.2);
  vec3 dawn = mix(vec3(0.86, 0.34, 0.10), vec3(0.50, 0.12, 0.22), smoothstep(0.02, 0.16, up));
  dawn = mix(dawn, vec3(0.13, 0.11, 0.36), smoothstep(0.12, 0.42, up));
  dawn = mix(dawn, vec3(0.03, 0.05, 0.17), smoothstep(0.40, 0.95, up));
  vec3 colour = mix(night, dawn, clamp(morning * (0.25 + 0.95 * near), 0.0, 1.0));
  for (int k = 0; k < 2; k += 1) {
    vec3 q = w * (80.0 + 70.0 * float(k));
    vec3 cell = floor(q);
    colour += vec3(0.85, 0.92, 1.0) * step(0.982, bit(cell)) * smoothstep(0.34, 0.0, length(fract(q) - 0.5)) * (0.5 + 0.4 * sin(clock * (1.0 + 3.0 * bit(cell + 1.0)) + bit(cell) * 60.0)) * (1.0 - 0.92 * morning * (0.4 + 0.6 * near));
  }
  float disc = smoothstep(0.9952, 0.9958, dot(w, moon));
  colour = mix(colour, vec3(0.72, 0.76, 0.88) * (0.74 + 0.30 * soft(w * 60.0)), disc);
  colour += vec3(0.42, 0.52, 0.85) * (0.30 * pow(max(dot(w, moon), 0.0), 260.0) + 0.13 * pow(max(dot(w, moon), 0.0), 26.0));
  // The sun, over the edge of the world.
  vec3 sun = normalize(vec3(0.06, -0.075 + 0.175 * morning, -1.0));
  float at = dot(w, sun);
  float ball = smoothstep(0.99755, 0.99790, at) * smoothstep(0.45, 0.62, morning);
  colour += vec3(1.0, 0.46, 0.14) * (0.30 * pow(max(at, 0.0), 90.0) + 0.16 * pow(max(at, 0.0), 10.0)) * morning;
  // Long clouds, dark by night, lit from under by morning.
  vec3 flat_ = vec3(w.x / (up + 0.10), w.z / (up + 0.10), 3.0);
  float cloud = smoothstep(0.50, 0.78, many(vec3(flat_.x * 0.45, flat_.y * 1.5 + clock * 0.006, 2.0))) * smoothstep(0.015, 0.10, up) * (1.0 - smoothstep(0.42, 0.8, up));
  vec3 lit = mix(vec3(0.050, 0.035, 0.095), mix(vec3(1.10, 0.42, 0.20), vec3(0.34, 0.14, 0.32), smoothstep(0.05, 0.34, up)) * (0.35 + 0.85 * near), morning);
  colour = mix(colour, lit, cloud * 0.72);
  colour = mix(colour, vec3(1.12, 0.80, 0.44), ball * (1.0 - 0.55 * cloud));
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      side: BackSide,
      uniforms: { clock: treasureClock, moon: { value: moonWay }, morning },
      vertexShader:
        "varying vec3 vWay;\nvoid main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -12;
  return { morning, sky };
}
