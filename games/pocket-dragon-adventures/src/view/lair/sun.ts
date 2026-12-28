import { Mesh, ShaderMaterial, SphereGeometry } from "three";

import { treasureClock } from "../treasures/looks.ts";

// The sun, boiling, as it hangs over the hall.
export function sunBall(size: number): Mesh {
  const sun = new Mesh(
    new SphereGeometry(size, 48, 32),
    new ShaderMaterial({
      fog: false,
      fragmentShader: `
varying vec3 vAt; varying vec3 vFacing; varying vec3 vEye; uniform float clock;
float bit(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float soft(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bit(i), bit(i + vec3(1, 0, 0)), f.x), mix(bit(i + vec3(0, 1, 0)), bit(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(bit(i + vec3(0, 0, 1)), bit(i + vec3(1, 0, 1)), f.x), mix(bit(i + vec3(0, 1, 1)), bit(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  vec3 w = normalize(vAt);
  float boil = soft(w * 7.0 + clock * 0.12) * 0.5 + soft(w * 17.0 - clock * 0.2) * 0.3 + soft(w * 39.0 + clock * 0.3) * 0.2;
  float face = clamp(dot(normalize(vFacing), normalize(vEye)), 0.0, 1.0);
  vec3 colour = mix(vec3(1.0, 0.25, 0.03), vec3(1.0, 0.86, 0.42), smoothstep(0.30, 0.72, boil)) * (1.1 + 0.6 * boil);
  colour += vec3(1.0, 0.5, 0.12) * pow(abs(1.0 - face), 2.0) * 1.2;
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      uniforms: { clock: treasureClock },
      vertexShader: `
varying vec3 vAt; varying vec3 vFacing; varying vec3 vEye;
void main() { vAt = position; vec4 e = modelViewMatrix * vec4(position, 1.0); vFacing = normalMatrix * normal; vEye = -e.xyz; gl_Position = projectionMatrix * e; }`,
    }),
  );
  sun.frustumCulled = false;
  return sun;
}
