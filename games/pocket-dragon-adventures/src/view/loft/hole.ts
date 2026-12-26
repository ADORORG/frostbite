import {
  BackSide,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  type Vector3,
} from "three";

import { treasureClock } from "../treasures/looks.ts";
import { surfacing } from "../world/stone.ts";

// What is seen through the hole in the Crossing's ceiling: the night sky with its stars and the moon going by. It lies flat across the far
// side of the hole, and what is on it is as far away as it should be.
const skyward = `
    vec2 s = way.xz / max(way.y, 0.05);
    float drift = soft(s * 3.0 + 4.0) * 0.6 + soft(s * 8.0) * 0.4;
    colour = mix(vec3(0.004, 0.008, 0.030), vec3(0.055, 0.045, 0.14), drift * drift);
    for (int k = 0; k < 2; k += 1) {
      vec2 c = s * (22.0 + 27.0 * float(k)); vec2 cell = floor(c);
      vec2 off = vec2(bit(cell + 3.0), bit(cell + 7.0)) - 0.5;
      colour += mix(vec3(0.8, 0.9, 1.0), vec3(1.0, 0.85, 0.7), bit(cell + 11.0)) * step(0.80, bit(cell)) * smoothstep(0.16, 0.0, length(fract(c) - 0.5 - off * 0.6)) * (0.7 + 0.3 * sin(clock * 3.0 + bit(cell) * 40.0)) * 1.5;
    }
    vec3 moon = normalize(vec3(0.42, 0.66, 0.62));
    float near = distance(way, moon);
    float face = smoothstep(0.082, 0.077, near);
    vec2 on = (way - moon).xz * 14.0;
    colour = mix(colour, vec3(1.0, 0.97, 0.88) * (0.62 - 0.30 * smoothstep(0.45, 0.75, soft(on * 1.6 + 5.0) * 0.6 + soft(on * 4.0) * 0.4)), face);
    colour += vec3(0.42, 0.50, 0.85) * (1.0 - face) * exp(-near * 6.5) * 0.32;`;
export function skyBeyond(wide: number, at: Vector3): Mesh {
  const far = new Mesh(
    new PlaneGeometry(wide, wide).rotateX(Math.PI / 2),
    new ShaderMaterial({
      fragmentShader: `
varying vec3 vWorld;
uniform float clock;
float bit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bit(i), bit(i + vec2(1, 0)), f.x), mix(bit(i + vec2(0, 1)), bit(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 way = normalize(vWorld - cameraPosition);
  vec3 colour;${skyward}
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      side: 2,
      uniforms: {
        clock: treasureClock,
      },
      vertexShader: `
varying vec3 vWorld;
void main() { vec4 at = modelMatrix * vec4(position, 1.0); vWorld = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
    }),
  );
  far.position.copy(at);
  return far;
}

// And what is seen down through the one in the garden: the Crossing's own floor, six metres below, in the warm light of its fires, and the
// dark of the rock all round.
export function farBelow(at: Vector3): Group {
  const deep = 6.2;
  const group = new Group();
  const ground = new Mesh(
    new CircleGeometry(4.4, 32).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: surfacing("floor").map, vertexColors: true }),
  );
  const spots = ground.geometry.getAttribute("position");
  const uv = ground.geometry.getAttribute("uv");
  const light: number[] = [];
  for (let k = 0; k < spots.count; k += 1) {
    uv.setXY(k, spots.getX(k) / 4, spots.getZ(k) / 4);
    light.push(...(k === 0 ? [1, 0.56, 0.26] : [0.05, 0.03, 0.03]));
  }
  ground.geometry.setAttribute("color", new Float32BufferAttribute(light, 3));
  ground.position.y = -deep;
  const sides = new Mesh(
    new CylinderGeometry(1.75, 4.4, deep - 0.55, 28, 1, true),
    new MeshBasicMaterial({ color: "#050507", side: BackSide }),
  );
  sides.position.y = -(deep + 0.55) / 2;
  group.add(ground, sides);
  group.position.copy(at);
  return group;
}
