import {
  AdditiveBlending,
  type BufferGeometry,
  Color,
  DoubleSide,
  InstancedMesh,
  type Matrix4,
  Mesh,
  ShaderMaterial,
} from "three";

import { clock } from "../matter.ts";
import { crackle } from "./energy.ts";

// The faces of a hologram: a skin of light, brightest at its edges, ruled with fine lines that climb, lit here and there like the windows
// of a city, and torn for an instant now and then as a signal is. It is built upward: below `grown` (metres over its own foot) it is there,
// at `grown` a bright line passes, and above there is nothing yet.
export type SolidLight = ShaderMaterial & {
  readonly uniforms: { readonly grown: { value: number } };
};

export function solidLight(
  colour: string,
  other: string,
  windows = 0,
  strength = 1,
): SolidLight {
  const uniforms = {
    first: { value: new Color(colour) },
    grown: { value: 99 },
    savageClock: clock,
    second: { value: new Color(other) },
    strength: { value: strength },
    windows: { value: windows },
  };
  return Object.assign(
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `
varying vec3 vN; varying vec3 vEye; varying vec3 vStands; varying vec2 vUv_; varying float vOwn;
uniform vec3 first; uniform vec3 second; uniform float grown; uniform float savageClock; uniform float strength; uniform float windows;
${crackle}
void main() {
  if (vStands.y > grown) discard;
  float t = savageClock;
  float lean = 1.0 - abs(dot(normalize(vN), normalize(vEye)));
  vec2 near = min(vUv_, 1.0 - vUv_); vec2 w = fwidth(vUv_) + 1e-5;
  float rim = 1.0 - smoothstep(0.0, 1.0, min(near.x / (w.x * 1.6), near.y / (w.y * 1.6)));
  float ruled = 0.6 + 0.4 * sin(vStands.y * 230.0 - t * 5.0);
  vec3 tint = mix(first, second, 0.5 + 0.5 * sin(vStands.y * 3.0 + vOwn * 6.0 + t * 0.6));
  vec3 light = tint * (0.06 + 0.42 * lean * lean) * ruled + tint * rim * 0.85;
  if (windows > 0.0) {
    vec2 g = vUv_ * vec2(3.0, windows); vec2 q = abs(fract(g) - 0.5);
    float on = step(0.52, h2_(floor(g) + vOwn * 91.0 + floor(t * 0.35 + vOwn * 9.0)));
    light += mix(tint, vec3(1.0, 0.86, 0.55), 0.6) * on * (1.0 - smoothstep(0.24, 0.32, max(q.x, q.y))) * 0.6 * step(0.3, abs(vN.x) + abs(vN.z));
  }
  light += vec3(0.9, 1.0, 1.0) * exp(-(grown - vStands.y) * 34.0) * 1.4;
  float torn = step(0.985, h2_(vec2(floor(vStands.y * 40.0), floor(t * 11.0)))); light *= 1.0 + torn * 1.5;
  gl_FragColor = vec4(light * strength * smoothstep(0.35, 1.2, length(vEye)), 1.0);
  #include <colorspace_fragment>
}`,
      side: DoubleSide,
      transparent: true,
      uniforms,
      vertexShader: `
varying vec3 vN; varying vec3 vEye; varying vec3 vStands; varying vec2 vUv_; varying float vOwn;
void main() {
  vec4 at = vec4(position, 1.0); vec3 n = normal; vOwn = 0.0;
  #ifdef USE_INSTANCING
    at = instanceMatrix * at; n = mat3(instanceMatrix) * n; vOwn = fract(float(gl_InstanceID) * 0.618034);
  #endif
  vStands = at.xyz; vUv_ = uv; vN = normalMatrix * n;
  vec4 eye = modelViewMatrix * at; vEye = -eye.xyz;
  gl_Position = projectionMatrix * eye;
}`,
    }),
    { uniforms },
  );
}

export const lightMesh = (shape: BufferGeometry, skin: SolidLight): Mesh =>
  Object.assign(new Mesh(shape, skin), { frustumCulled: false });

export function lightCopies(
  shape: BufferGeometry,
  skin: SolidLight,
  places: readonly Matrix4[],
): InstancedMesh {
  const made = new InstancedMesh(shape, skin, places.length);
  places.forEach((place, k) => {
    made.setMatrixAt(k, place);
  });
  made.frustumCulled = false;
  return made;
}
