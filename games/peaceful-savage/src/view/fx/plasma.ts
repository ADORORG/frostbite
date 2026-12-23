import {
  AdditiveBlending,
  Color,
  IcosahedronGeometry,
  InstancedMesh,
  ShaderMaterial,
} from "three";

import { clock } from "../matter.ts";
import { crackle } from "./energy.ts";

// A mote of plasma: a bubble with a storm in it. Threads of lightning feel about inside for its skin, its heart beats, and its rim shines the
// colours of oil on water. Every one is on its own in time and turned its own way.
export function plasmaBalls(count: number): InstancedMesh {
  const made = new InstancedMesh(
    new IcosahedronGeometry(0.095, 4),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec3 vN; varying vec3 vEye; varying vec3 vOn; varying float vOwn; uniform float savageClock; uniform vec3 cool; uniform vec3 warm;
${crackle}
void main() {
  vec3 n = normalize(vN); vec3 v = normalize(vEye); float facing = clamp(dot(n, v), 0.0, 1.0); float t = savageClock * 1.3 + vOwn * 50.0;
  vec3 p = normalize(vOn);
  float storm = 0.0;
  // Each thread is where two slow waves cross on the ball.
  for (int k = 0; k < 3; k += 1) {
    float f = float(k); vec3 q = p * (2.2 + f) + vec3(t * 0.5, -t * 0.4, t * 0.3) * (1.0 + f * 0.3) + f * 7.0;
    float a = sin(q.x + 1.7 * sin(q.y * 1.3 + t * 0.7)) + cos(q.z * 1.4 + 1.4 * sin(q.x * 1.1)) * 0.7;
    storm += pow(clamp(1.0 - abs(a) * 1.5, 0.0, 1.0), 7.0) * (0.9 - f * 0.22);
  }
  float beat = 0.7 + 0.3 * sin(t * 3.1); float heart = pow(facing, 7.0) * beat;
  vec3 oil = 0.55 + 0.45 * cos(vec3(0.0, 2.1, 4.2) + (1.0 - facing) * 7.0 + t * 0.4);
  vec3 light = mix(cool, warm, 0.5 + 0.5 * sin(t * 0.5 + p.y * 2.0)) * (storm * 1.25 + 0.10) + vec3(1.0) * heart * 0.9 + oil * cool * pow(1.0 - facing, 2.2) * 1.1;
  gl_FragColor = vec4(light * smoothstep(0.25, 0.9, length(vEye)), 1.0);
  #include <colorspace_fragment>
}`,
      transparent: true,
      uniforms: {
        cool: { value: new Color("#3fd0ff") },
        savageClock: clock,
        warm: { value: new Color("#a56bff") },
      },
      vertexShader: `varying vec3 vN; varying vec3 vEye; varying vec3 vOn; varying float vOwn;
void main() { vOwn = fract(float(gl_InstanceID) * 0.618034); vOn = position; vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vEye = -at.xyz; vN = normalMatrix * mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * at; }`,
    }),
    count,
  );
  made.frustumCulled = false;
  made.name = "plasma";
  return made;
}
