import {
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";

import type { Sky } from "./pose.ts";

// What is coming down. One cloud of small pieces fills the air round the camera, each keeping its place in the world as the kart drives through
// them, and they are whatever the weather is: long bright streaks of rain; sleet, short and grey and slanting; snow, soft flakes that
// drift and turn; hail, hard white balls that come down fast and bounce off the road.
export interface Falling {
  readonly group: Group;
  update(sky: Sky, eye: Vector3, ground: number, time: number): void;
}

export function createFalling(amount: number): Falling {
  const group = new Group();
  const count = Math.round(900 + 2_300 * amount);
  const shape = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(1, 1);
  shape.setAttribute("position", quad.getAttribute("position"));
  shape.setIndex(quad.getIndex());
  const seeds = new Float32Array(count * 4);
  for (let k = 0; k < count * 4; k += 1) {
    const v = Math.sin(k * 127.1 + 311.7) * 43758.5453;
    seeds[k] = v - Math.floor(v);
  }
  shape.setAttribute("seed", new InstancedBufferAttribute(seeds, 4));
  shape.instanceCount = count;
  const uniforms = {
    clock: { value: 0 },
    eye: { value: new Vector3() },
    ground: { value: 0 },
    kinds: { value: [0, 0, 0, 0] },
    tint: { value: new Color("#cfe0f5") },
    wind: { value: 0 },
  };
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: `
varying vec2 vAt; varying float vKind; varying float vFade; uniform vec3 tint;
void main() {
  vec2 p = vAt * 2.0;
  float a;
  if (vKind < 0.5) a = (1.0 - smoothstep(0.2, 1.0, abs(p.x))) * (1.0 - smoothstep(0.1, 1.0, abs(p.y))) * 0.34;
  else if (vKind < 1.5) a = (1.0 - smoothstep(0.2, 1.0, abs(p.x))) * (1.0 - smoothstep(0.5, 1.0, abs(p.y))) * 0.62;
  else if (vKind < 2.5) { float r = length(p); float arm = 0.72 + 0.28 * cos(atan(p.y, p.x) * 6.0); a = (1.0 - smoothstep(0.15, 1.0, r / arm)) * 0.9; }
  else { float r = length(p); a = 1.0 - smoothstep(0.82, 1.0, r); }
  vec3 c = vKind > 2.5 ? mix(vec3(0.55, 0.63, 0.75), vec3(1.0), smoothstep(0.9, -0.2, length(p - vec2(-0.3, 0.35)))) : tint * (vKind > 1.5 ? 1.1 : 0.9);
  gl_FragColor = vec4(c, a * vFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      transparent: true,
      uniforms,
      vertexShader: `
attribute vec4 seed; uniform float clock; uniform vec3 eye; uniform float ground; uniform float kinds[4]; uniform float wind;
varying vec2 vAt; varying float vKind; varying float vFade;
void main() {
  // Which sort this one is just now: they are shared out by how much of each there is.
  float total = kinds[0] + kinds[1] + kinds[2] + kinds[3];
  float pick = seed.w;
  float kind = pick < kinds[0] ? 0.0 : pick < kinds[0] + kinds[1] ? 1.0 : pick < kinds[0] + kinds[1] + kinds[2] ? 2.0 : 3.0;
  float there = step(pick, total) * (kind > 2.5 ? step(fract(seed.x * 57.0), 0.45) : 1.0);
  vec3 box = kind > 1.5 && kind < 2.5 ? vec3(22.0, 9.0, 30.0) : vec3(24.0, 11.0, 38.0);
  float drop = kind < 0.5 ? 17.0 : kind < 1.5 ? 12.0 : kind < 2.5 ? 1.7 + seed.y : 15.0;
  vec3 p = seed.xyz * box;
  p.y -= clock * drop;
  p.x += clock * (kind < 2.5 ? wind * (kind > 1.5 ? 0.9 : 2.4) : 0.0) + (kind > 1.5 && kind < 2.5 ? 0.8 * sin(clock * 1.1 + seed.w * 60.0) : 0.0);
  vec3 middle = eye + vec3(0.0, 2.0, -box.z * 0.28);
  p = mod(p - middle, box) - box * 0.5 + middle;
  float over = p.y - ground;
  // Hail comes back up off the road.
  if (kind > 2.5 && over < 1.0) { float u = clamp(1.0 - over, 0.0, 2.0) * 0.5; p.y = ground + 0.03 + 0.75 * sin(min(1.0, u * 1.0) * 3.1416) * (0.4 + seed.y); p.x += (seed.x - 0.5) * u; }
  vec4 seen = viewMatrix * vec4(p, 1.0);
  vec3 fall = mat3(viewMatrix) * normalize(vec3(-wind * (kind < 1.5 ? 0.16 : 0.0), 1.0, 0.0));
  vec2 size = kind < 0.5 ? vec2(0.011, 0.62) : kind < 1.5 ? vec2(0.016, 0.17) : kind < 2.5 ? vec2(0.045 + 0.05 * seed.y) : vec2(0.045 + 0.035 * seed.y);
  if (kind < 1.5) { vec2 up = normalize(fall.xy + vec2(0.0, 1e-4)); seen.xy += up * position.y * size.y + vec2(up.y, -up.x) * position.x * size.x; }
  else { float turn = clock * (seed.x - 0.5) * 3.0 + seed.w * 6.0; seen.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * size; }
  vAt = position.xy; vKind = kind;
  vFade = there * smoothstep(0.4, 1.6, -seen.z) * step(ground - 0.2, p.y);
  gl_Position = projectionMatrix * seen;
  if (vFade <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  group.add(mesh);
  return {
    group,
    update(sky, eye, ground, time) {
      group.visible = sky.rain + sky.sleet + sky.snow + sky.hail > 0.01;
      uniforms.clock.value = time;
      uniforms.eye.value.copy(eye);
      uniforms.ground.value = ground;
      uniforms.kinds.value = [sky.rain, sky.sleet, sky.snow, sky.hail];
      uniforms.wind.value = 0.8 + 0.5 * Math.sin(time * 0.3) + sky.sleet * 1.6;
    },
  };
}

// How the air looks in it: its colour and how thick it is.
const airs = {
  clear: ["#1a0c30", 0.011],
  dry: ["#a0563c", 0.012],
  hail: ["#2c3044", 0.02],
  rain: ["#25313c", 0.024],
  sleet: ["#3a4652", 0.029],
  snow: ["#8e9cb4", 0.036],
} as const;
const shade = new Color();
export function airOf(sky: Sky, into: Color): number {
  let thick = 0;
  into.setRGB(0, 0, 0);
  for (const kind of [
    "clear",
    "dry",
    "hail",
    "rain",
    "sleet",
    "snow",
  ] as const) {
    const [colour, dense] = airs[kind];
    into.add(shade.set(colour).multiplyScalar(sky[kind]));
    thick += dense * sky[kind];
  }
  return thick;
}
