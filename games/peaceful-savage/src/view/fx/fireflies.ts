import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Points,
  ShaderMaterial,
} from "three";

import { clock, tall } from "../matter.ts";
import { noise } from "../palette.ts";

// Fireflies over the meadow and the porch: each flies a wandering loop of its own, brightens and goes dark in its own time, and leaves a
// short smear of light in the air behind it.
const flies = 240;
const tail = 5;

export function fireflies(): Points<BufferGeometry, ShaderMaterial> {
  const random = noise(131);
  const home = new Float32Array(flies * tail * 3);
  const own = new Float32Array(flies * tail * 3);
  for (let fly = 0; fly < flies; fly += 1) {
    const at = [
      (random() - 0.5) * 46,
      0.5 + random() * 2.2,
      -1.5 - random() * 26,
    ];
    const [seed, kind] = [random(), random()];
    for (let k = 0; k < tail; k += 1) {
      home.set(at, (fly * tail + k) * 3);
      own.set([seed, k / tail, kind], (fly * tail + k) * 3);
    }
  }
  const shape = new BufferGeometry()
    .setAttribute("position", new BufferAttribute(home, 3))
    .setAttribute("own", new BufferAttribute(own, 3));
  const made = new Points(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying float vLit; varying float vKind;
void main() {
  float d = length(gl_PointCoord * 2.0 - 1.0); float heart = exp(-d * d * 22.0) * 1.5 + exp(-d * 4.5) * 0.3 * (1.0 - d);
  vec3 tint = vKind < 0.72 ? vec3(1.0, 0.76, 0.24) : vKind < 0.88 ? vec3(0.55, 1.0, 0.55) : vec3(0.62, 0.78, 1.0);
  gl_FragColor = vec4(mix(tint, vec3(1.0), clamp(heart - 0.6, 0.0, 1.0)) * max(0.0, heart) * vLit, 1.0);
  #include <colorspace_fragment>
}`,
      transparent: true,
      uniforms: { savageClock: clock, tall },
      vertexShader: `attribute vec3 own; uniform float savageClock; uniform float tall; varying float vLit; varying float vKind;
void main() {
  float s = own.x * 100.0; float t = savageClock - own.y * 0.34;
  vec3 at = position + vec3(sin(t * 0.31 + s) * 0.7 + sin(t * 1.1 + s * 2.0) * 0.18, sin(t * 0.7 + s * 1.7) * 0.35, cos(t * 0.27 + s * 1.3) * 0.7 + cos(t * 0.9 + s) * 0.2);
  float blink = max(0.0, sin(t * (0.9 + own.x * 0.9) + s * 2.1));
  vLit = (0.06 + 0.94 * blink * blink) * (1.0 - own.y) * (1.0 - own.y); vKind = own.z;
  vec4 eye = modelViewMatrix * vec4(at, 1.0); gl_Position = projectionMatrix * eye;
  gl_PointSize = clamp(0.13 * (1.0 - own.y * 0.6) * projectionMatrix[1][1] * tall / max(0.3, -eye.z), 1.0, 0.05 * tall);
}`,
    }),
  );
  made.frustumCulled = false;
  made.name = "fireflies";
  return made;
}
