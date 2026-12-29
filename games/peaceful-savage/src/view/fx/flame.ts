import {
  AdditiveBlending,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Vector3,
} from "three";

import { clock } from "../matter.ts";

// Fire with a body: tongues that climb, split and go out at their edges, pale at the heart and deep red at the tips, always turned to
// whoever looks. One flat sheet each; two or three of different heights make a fire.
export interface Flame {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  // `strong`: 0 out, 1 burning. It turns about its own foot to face the camera, and never lies down.
  update(eye: Vector3 | null, strong: number): void;
}

export function createFlame(high: number, wide: number, seed: number): Flame {
  const strength = { value: 0 };
  const mesh = new Mesh(
    new PlaneGeometry(1, 1).translate(0, 0.5, 0),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec2 vAt; uniform float savageClock; uniform float strong; uniform float seed;
float spot(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(spot(i), spot(i + vec2(1, 0)), f.x), mix(spot(i + vec2(0, 1)), spot(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float up = vAt.y; float t = savageClock + seed * 3.7; vec2 p = vec2((vAt.x - 0.5) * 2.0, up);
  // The higher, the more the air throws it about.
  p.x += (noise(vec2(up * 2.6 - t * 2.1, seed * 7.0)) - 0.5) * up * 1.1;
  float lick = noise(vec2(p.x * 3.2 + seed, up * 2.4 - t * 2.9)) * 0.62 + noise(vec2(p.x * 7.0 - seed, up * 5.0 - t * 4.6)) * 0.38;
  float body = 1.0 - abs(p.x) / (0.62 * pow(max(0.0, 1.0 - up), 0.55) + 0.06);
  float hot = smoothstep(0.0, 0.9, body) * smoothstep(0.0, 0.07, up) * 1.5 - up * 0.72 - (1.0 - lick) * (0.25 + up * 1.35);
  hot = clamp(hot * 0.86 * strong + (strong - 1.0) * 0.4, 0.0, 1.0);
  vec3 fire = mix(vec3(0.62, 0.05, 0.03), vec3(1.0, 0.34, 0.05), smoothstep(0.05, 0.35, hot));
  fire = mix(fire, vec3(1.0, 0.78, 0.32), smoothstep(0.42, 0.9, hot));
  fire = mix(fire, vec3(1.0, 0.95, 0.8), smoothstep(0.92, 1.0, hot) * 0.7);
  gl_FragColor = vec4(fire, smoothstep(0.0, 0.3, hot) * 0.66);
  #include <colorspace_fragment>
}`,
      side: 2,
      transparent: true,
      uniforms: { savageClock: clock, seed: { value: seed }, strong: strength },
      vertexShader:
        "varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  mesh.scale.set(wide, high, 1);
  mesh.visible = false;
  mesh.name = "flame";
  return {
    mesh,
    update(eye, strong) {
      strength.value = strong;
      mesh.visible = strong > 0.01;
      if (eye === null || !mesh.visible) return;
      const at = mesh.getWorldPosition(mesh.position.clone());
      mesh.rotation.y = Math.atan2(eye.x - at.x, eye.z - at.z);
    },
  };
}
