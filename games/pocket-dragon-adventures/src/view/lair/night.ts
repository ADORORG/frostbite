import {
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
} from "three";

import { treasureClock } from "../treasures/looks.ts";

// The night over the Lair and over the sky garden: stars that twinkle, a drift of galaxy across them, a great moon, and a glow along the
// horizon.
export function nightSky(
  horizon: string,
  galaxy: string,
  moon: Vector3,
  // What clouds it over: a colour, and how much of the sky it hides.
  cover: { readonly value: Vector4 } = { value: new Vector4(0, 0, 0, 0) },
): Mesh {
  const sky = new Mesh(
    new SphereGeometry(140, 32, 20),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: `
varying vec3 vWay;
uniform float clock;
uniform vec3 horizon;
uniform vec3 galaxy;
uniform vec3 moon;
uniform vec4 cover;
float bit(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float soft(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bit(i), bit(i + vec3(1, 0, 0)), f.x), mix(bit(i + vec3(0, 1, 0)), bit(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(bit(i + vec3(0, 0, 1)), bit(i + vec3(1, 0, 1)), f.x), mix(bit(i + vec3(0, 1, 1)), bit(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  vec3 w = normalize(vWay);
  vec3 colour = mix(horizon, vec3(0.010, 0.012, 0.040), smoothstep(-0.05, 0.5, w.y));
  float band = exp(-pow(abs(dot(w, normalize(vec3(0.55, 0.45, -0.7))) * 2.6), 2.0));
  float drift = soft(w * 4.0) * 0.6 + soft(w * 9.0) * 0.3 + soft(w * 21.0) * 0.1;
  colour += galaxy * band * drift * drift * 0.75;
  for (int k = 0; k < 2; k += 1) {
    vec3 q = w * (70.0 + 60.0 * float(k));
    vec3 cell = floor(q);
    float there = step(0.985 - 0.02 * band, bit(cell));
    vec3 off = fract(q) - 0.5;
    colour += vec3(0.85, 0.92, 1.0) * there * smoothstep(0.32, 0.0, length(off)) * (0.55 + 0.45 * sin(clock * (1.0 + 3.0 * bit(cell + 1.0)) + bit(cell) * 60.0));
  }
  float near = dot(w, normalize(moon));
  float disc = smoothstep(0.9930, 0.9938, near);
  float face = 0.72 + 0.28 * soft(w * 60.0) + 0.12 * soft(w * 140.0);
  colour = mix(colour, vec3(0.70, 0.74, 0.86) * face, disc);
  colour += vec3(0.45, 0.55, 0.85) * (0.34 * pow(max(near, 0.0), 220.0) + 0.16 * pow(max(near, 0.0), 24.0));
  float cloud = clamp(cover.a * (1.15 - 0.35 * soft(w * vec3(3.0, 7.0, 3.0) + clock * 0.05)) - 0.06, 0.0, 1.0);
  colour = mix(colour, cover.rgb * (0.85 + 0.4 * soft(w * vec3(4.0, 9.0, 4.0) - clock * 0.04)), cloud);
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      side: BackSide,
      uniforms: {
        clock: treasureClock,
        cover,
        galaxy: { value: new Color(galaxy) },
        horizon: { value: new Color(horizon) },
        moon: { value: moon },
      },
      vertexShader: `
varying vec3 vWay;
void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}
