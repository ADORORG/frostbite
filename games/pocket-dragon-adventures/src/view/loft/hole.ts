import {
  Color,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Vector3,
} from "three";

import { treasureClock } from "../treasures/looks.ts";

// A hole broken through thick stone, drawn on one flat piece: whoever looks at it sees its broken edge, the rough rock of its sides going
// in, and at the far end of them what lies beyond: the night sky, from the Crossing; the Crossing's warm dark, from the garden.
export function brokenHole(
  reach: number,
  deep: number,
  beyond: "sky" | "depths",
  at: Vector3,
): Mesh {
  const hole = new Mesh(
    // Flat, facing up from above or down from below: it is drawn from both sides.
    new PlaneGeometry(reach * 2.6, reach * 2.6).rotateX(Math.PI / 2),
    new ShaderMaterial({
      fragmentShader: `
varying vec3 vWorld;
uniform float clock; uniform float reach; uniform float deep; uniform float open; uniform vec3 middle; uniform vec3 lip;
float bit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bit(i), bit(i + vec2(1, 0)), f.x), mix(bit(i + vec2(0, 1)), bit(i + vec2(1, 1)), f.x), f.y); }
float edgeAt(float a, float h) {
  return reach * open * (0.78 + 0.13 * sin(a * 3.0 + 1.0) + 0.09 * sin(a * 7.0 + h * 2.0) + 0.14 * (soft(vec2(a * 5.0 + 20.0, h * 3.0)) - 0.5));
}
void main() {
  vec2 p = vWorld.xz - middle.xz;
  float a = atan(p.y, p.x);
  if (length(p) > edgeAt(a, 0.0)) discard;
  vec3 way = normalize(vWorld - cameraPosition);
  // Walk in along the look until the rock's side is met or the far end is.
  float steep = max(abs(way.y), 0.02);
  float hit = 1.0;
  vec2 q = p;
  for (int k = 1; k <= 12; k += 1) {
    float t = float(k) / 12.0;
    q = p + way.xz / steep * deep * t;
    if (length(q) > edgeAt(atan(q.y, q.x), t * deep)) { hit = t; break; }
    hit = 2.0;
  }
  vec3 colour;
  if (hit < 1.5) {
    float around = atan(q.y, q.x);
    float rock = soft(vec2(around * 9.0, hit * deep * 5.0)) * 0.6 + soft(vec2(around * 26.0, hit * deep * 15.0)) * 0.4;
    colour = lip * (0.25 + 0.9 * rock) * mix(1.0, ${beyond === "sky" ? "1.9" : "0.35"}, hit);
  } else {
    ${
      beyond === "sky"
        ? `vec2 s = way.xz / steep;
    float drift = soft(s * 3.0 + 4.0) * 0.6 + soft(s * 8.0) * 0.4;
    colour = mix(vec3(0.05, 0.10, 0.30), vec3(0.42, 0.30, 0.75), drift * drift);
    vec2 c = s * 22.0; vec2 cell = floor(c);
    colour += vec3(0.9, 0.95, 1.0) * step(0.90, bit(cell)) * smoothstep(0.30, 0.0, length(fract(c) - 0.5)) * (0.6 + 0.4 * sin(clock * 3.0 + bit(cell) * 40.0)) * 1.6;`
        : `vec2 s = q * 1.4;
    colour = mix(vec3(0.02, 0.035, 0.04), vec3(0.42, 0.20, 0.06), 0.35 + 0.35 * soft(s + clock * 0.2)) * 0.6;`
    }
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      side: 2,
      uniforms: {
        clock: treasureClock,
        deep: { value: deep },
        lip: { value: new Color(beyond === "sky" ? "#5a6470" : "#6a6478") },
        middle: { value: at.clone() },
        open: { value: 1 },
        reach: { value: reach },
      },
      vertexShader: `
varying vec3 vWorld;
void main() { vec4 at = modelMatrix * vec4(position, 1.0); vWorld = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
    }),
  );
  hole.position.copy(at);
  return hole;
}

// How far it has broken open (0 to 1).
export function setOpen(hole: Mesh, open: number): void {
  const { material } = hole;
  if (!(material instanceof ShaderMaterial)) return;
  const known = material.uniforms["open"];
  if (known !== undefined) known.value = open;
  hole.visible = open > 0.01;
}
