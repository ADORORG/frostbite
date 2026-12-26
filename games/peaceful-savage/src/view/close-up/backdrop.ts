import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
  Vector2,
} from "three";

import { clock } from "../matter.ts";

// What is behind and under a thing held up close: the dark, tinted by the thing's own glow, with smoke drifting in it and light leaning
// down through the smoke; and a disc of dark polished stone with two rings of light and a ring of signs in it.
export const surrounds = {
  // How much of the disc's world is lit for a little scene played out on it (0 for a thing held up alone, 1 for a whole small sky).
  day: { value: 0 },
  glow: { value: new Color("#ffffff") },
  middle: { value: new Vector2() },
  savageClock: clock,
  shape: { value: 16 / 9 },
  sky: { value: new Color("#1a1440") },
};

export function darkness(): Mesh {
  const back = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      fragmentShader: `
varying vec2 vAt; uniform vec3 glow; uniform vec3 sky; uniform float day; uniform float savageClock; uniform float shape; uniform vec2 middle;
float bit(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float smoke(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bit(i), bit(i + vec2(1, 0)), f.x), mix(bit(i + vec2(0, 1)), bit(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 q = vec2(vAt.x * shape, vAt.y);
  float far = length(q - middle * vec2(shape, 1.0) - vec2(0.0, 0.05));
  float drift = smoke(q * 2.2 + vec2(savageClock * 0.05, -savageClock * 0.03)) * 0.6 + smoke(q * 5.0 - savageClock * 0.06) * 0.4;
  float shaft = pow(smoke(vec2((q.x * 0.82 + q.y * 0.57) * 5.0 + 3.0, savageClock * 0.08)), 3.0) * smoothstep(-1.1, 1.0, q.y);
  vec3 dark = mix(vec3(0.012, 0.006, 0.030), vec3(0.044, 0.024, 0.100), vAt.y * 0.5 + 0.5);
  vec3 lit = dark + glow * exp(-far * far * 2.6) * (0.11 + 0.12 * drift) + vec3(1.0, 0.76, 0.42) * shaft * 0.09;
  vec3 open = mix(sky * 1.5, sky * 0.5, smoothstep(-0.5, 1.0, vAt.y)) * (0.85 + 0.3 * drift) + vec3(1.0, 0.62, 0.36) * exp(-pow(vAt.y + 0.35, 2.0) * 9.0) * 0.16;
  float star = step(0.9975, bit(floor(q * 130.0))) * smoothstep(-0.1, 0.5, vAt.y) * (0.5 + 0.5 * sin(savageClock * 2.0 + q.x * 90.0));
  lit = mix(lit, open + star, day);
  gl_FragColor = vec4(lit * (1.0 - 0.45 * smoothstep(0.8, 2.0, length(q))), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      uniforms: surrounds,
      vertexShader:
        "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }",
    }),
  );
  back.frustumCulled = false;
  back.renderOrder = -10;
  return back;
}

export function plinth(): Group {
  const base = new Group();
  const disc = new Mesh(
    new CylinderGeometry(1.15, 1.28, 0.16, 96),
    new MeshStandardMaterial({
      color: "#1f1540",
      metalness: 0.15,
      roughness: 0.72,
    }),
  );
  disc.position.y = -0.08;
  const light = new Mesh(
    new RingGeometry(0.78, 1.06, 128, 1).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `
varying vec2 vAt; uniform vec3 glow; uniform float savageClock;
void main() {
  float r = length(vAt); float a = atan(vAt.y, vAt.x);
  float rings = smoothstep(0.012, 0.0, abs(r - 1.03)) + 0.7 * smoothstep(0.008, 0.0, abs(r - 0.81));
  // The signs between the rings: strokes, dots and steps, going slowly round.
  float turn = (a + savageClock * 0.06) * 24.0 / 6.28318; float cell = floor(turn); vec2 f = vec2(fract(turn) - 0.5, (r - 0.92) / 0.085);
  float pick = fract(sin(cell * 91.7) * 4375.5);
  float sign_ = pick < 0.25 ? smoothstep(0.09, 0.04, abs(f.x)) * step(abs(f.y), 0.7)
    : pick < 0.5 ? smoothstep(0.1, 0.05, abs(length(f * vec2(1.3, 0.5)) - 0.26))
    : pick < 0.75 ? smoothstep(0.1, 0.04, abs(abs(f.x) * 1.6 + f.y * 0.5 - 0.1)) * step(abs(f.y), 0.7)
    : smoothstep(0.16, 0.1, length(vec2(f.x, fract(f.y * 1.2) * 0.8 - 0.4)));
  sign_ *= step(abs(f.x), 0.38);
  gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.28), glow, 0.45) * (rings * 1.7 + sign_ * (0.55 + 0.45 * sin(savageClock * 1.6 + cell))), 1.0);
}`,
      transparent: true,
      uniforms: surrounds,
      vertexShader:
        "varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  light.position.y = 0.004;
  base.add(disc, light);
  return base;
}
