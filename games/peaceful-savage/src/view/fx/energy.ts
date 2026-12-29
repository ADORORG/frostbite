import {
  AdditiveBlending,
  type BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  ShaderMaterial,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { taperedTube } from "../body/tube.ts";
import { clock } from "../matter.ts";

// Light with a current in it. Every line of magic in the world is made of this: a white heart, a coloured sheath that shifts like oil on
// water, filaments that crawl along it, pulses that run from one end to the other, and here and there a spark that jumps out of it. It is
// drawn from its beginning to its end (`drawn`), with a hot point where it is being drawn, and thins to nothing close to the eye, so a
// line that passes the camera is never a flat ribbon across the picture.
export interface Energy {
  readonly core?: string;
  readonly edge: string;
  readonly far?: string;
  readonly power?: number;
  // How many pulses there are along it, and how fast they run.
  readonly pulses?: number;
  readonly speed?: number;
}

export type EnergyMaterial = ShaderMaterial & {
  readonly uniforms: {
    readonly drawn: { value: number };
    readonly strength: { value: number };
  };
};

export const crackle = `
float h1_(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2_(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2_(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2_(i), h2_(i + vec2(1.0, 0.0)), f.x), mix(h2_(i + vec2(0.0, 1.0)), h2_(i + vec2(1.0, 1.0)), f.x), f.y); }`;

export function energy(look: Energy): EnergyMaterial {
  const uniforms = {
    core: { value: new Color(look.core ?? "#fff8e4") },
    drawn: { value: 1 },
    edge: { value: new Color(look.edge) },
    far_: { value: new Color(look.far ?? look.edge) },
    pulses: { value: look.pulses ?? 3 },
    savageClock: clock,
    speed: { value: look.speed ?? 0.35 },
    strength: { value: look.power ?? 1 },
  };
  const made = new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fragmentShader: `
varying vec2 vWay; varying vec3 vNormal_; varying vec3 vEye;
uniform vec3 core; uniform vec3 edge; uniform vec3 far_; uniform float drawn; uniform float pulses; uniform float speed; uniform float strength; uniform float savageClock;
${crackle}
void main() {
  if (vWay.y > drawn) discard;
  float far = length(vEye);
  float facing = abs(dot(normalize(vNormal_), normalize(vEye)));
  float t = savageClock;
  // Filaments crawl along it; pulses run through; a spark jumps out for a moment here and there.
  float crawl = n2_(vec2(vWay.y * 46.0 - t * 2.6, vWay.x * 3.0)) * 0.6 + n2_(vec2(vWay.y * 120.0 + t * 4.0, vWay.x * 5.0 + 7.0)) * 0.4;
  float run = pow(0.5 + 0.5 * sin((vWay.y * pulses - t * speed) * 6.2832), 14.0);
  float jump = step(0.972, h2_(vec2(floor(vWay.y * 70.0), floor(t * 14.0)))) * step(0.4, h1_(floor(t * 9.0)));
  float flick = 0.86 + 0.14 * n2_(vec2(t * 17.0, 3.0));
  float shimmer = 0.5 + 0.5 * sin(vWay.y * 21.0 + facing * 5.0 + t * 1.7);
  vec3 sheath = mix(edge, far_, shimmer);
  float tip = drawn < 0.999 ? exp(-(drawn - vWay.y) * 40.0) : 0.0;
  float heat = smoothstep(0.35, 1.0, facing);
  vec3 light = sheath * (0.16 + 0.62 * crawl) + core * heat * (0.02 + 0.42 * run + 0.7 * jump) + sheath * run * 0.9 + core * tip * 2.0;
  float near = smoothstep(0.45, 1.5, far);
  gl_FragColor = vec4(light * flick * strength * near, 1.0);
  #include <colorspace_fragment>
}`,
    side: DoubleSide,
    transparent: true,
    uniforms,
    vertexShader: `
varying vec2 vWay; varying vec3 vNormal_; varying vec3 vEye;
void main() {
  vWay = uv;
  vNormal_ = normalMatrix * normal;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vEye = -at.xyz;
  gl_Position = projectionMatrix * at;
}`,
  });
  return Object.assign(made, { uniforms });
}

// A line of light through some points: how far along it each place is (0 to 1) is laid where the light looks for it.
export function ray(
  points: readonly Vector3[],
  thick: number,
  sides = 5,
  from = 0,
  to = 1,
): BufferGeometry {
  const shape = taperedTube(points, { radius: () => thick, sides });
  const way = shape.getAttribute("uv");
  let long = 1e-6;
  for (let i = 0; i < way.count; i += 1) long = Math.max(long, way.getY(i));
  shape.setAttribute(
    "uv",
    new Float32BufferAttribute(
      Array.from({ length: way.count }, (_, i) => [
        way.getX(i),
        from + ((to - from) * way.getY(i)) / long,
      ]).flat(),
      2,
    ),
  );
  return shape;
}

// The points of a ring (or part of one, `turns` of it) about the middle, flat on the ground.
export const ringOf = (
  radius: number,
  high = 0,
  turns = 1,
  count = 64,
): Vector3[] =>
  Array.from({ length: count + 1 }, (_, at) => {
    const a = (at / count) * Math.PI * 2 * turns;
    return new Vector3(Math.cos(a) * radius, high, Math.sin(a) * radius);
  });

// Several lines as one shape.
export function together(parts: readonly BufferGeometry[]): BufferGeometry {
  const made = mergeGeometries([...parts]);
  for (const part of parts) part.dispose();
  return made;
}
