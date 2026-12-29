import { Color, DoubleSide, ShaderMaterial, type Texture } from "three";

import { clock } from "../matter.ts";
import { crackle } from "../fx/energy.ts";

// What a page is made of. The paper is old: fibres in it, a stain or two, browner at its edges, and it darkens into the fold. The ink of the
// pictures is a brown black; the ink of the words is faint until the eye comes to it, when it flares gold and settles dark and sure, a glint
// left in it. The page keeps its own light, so it can be read in a room that has none.
export interface Paper {
  readonly material: ShaderMaterial;
  // What is on it, and how many of its words have been read (whole words, and part of the next).
  read(words: number): void;
  write(on: Texture | null): void;
}

export type Side = "left" | "right" | "scroll";

const folds: Readonly<Record<Side, number>> = { left: 1, right: 0, scroll: 9 };

export function paper(side: Side, tint = "#e9d8b2"): Paper {
  const uniforms = {
    fold: { value: folds[side] },
    on: { value: null as Texture | null },
    read: { value: 0 },
    savageClock: clock,
    tint: { value: new Color(tint) },
    written: { value: 0 },
  };
  const material = new ShaderMaterial({
    fragmentShader: `
varying vec2 vAt; varying vec3 vN; varying vec3 vEye; uniform sampler2D on; uniform float written; uniform float read; uniform float fold; uniform vec3 tint; uniform float savageClock;
${crackle}
float litOf(vec4 mark) { float place = floor(mark.g / max(mark.r, 0.01) * 42.5 + 0.5); return read - place; }
void main() {
  float fibre = n2_(vAt * vec2(420.0, 60.0)) * 0.5 + n2_(vAt * vec2(60.0, 380.0) + 9.0) * 0.5;
  float stain = n2_(vAt * 3.1 + fold * 5.0) * 0.6 + n2_(vAt * 9.0 + 3.0) * 0.4;
  vec2 e = min(vAt, 1.0 - vAt); float edge = min(e.x, e.y) + (n2_(vAt * 26.0) - 0.5) * 0.03;
  vec3 sheet = tint * (0.86 + 0.16 * fibre) * mix(vec3(0.80, 0.68, 0.50), vec3(1.0), smoothstep(0.0, 0.16, edge) * (0.55 + 0.45 * smoothstep(0.25, 0.6, stain)));
  // Darker into the fold.
  float gutter = fold < 5.0 ? abs(vAt.x - fold) : 1.0; sheet *= 0.42 + 0.58 * smoothstep(0.0, 0.17, gutter);
  if (fold > 5.0) { float torn = min(vAt.x, 1.0 - vAt.x) + (n2_(vec2(vAt.y * 40.0, step(0.5, vAt.x) * 9.0)) - 0.5) * 0.028; if (torn < 0.012) discard; }
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0); float light = 0.66 + 0.42 * max(0.0, dot(n, normalize(vec3(-0.35, 0.55, 0.85))));
  vec3 colour = sheet * light;
  if (written > 0.5) {
    vec4 mark = texture2D(on, vAt); float since = litOf(mark); float reached = smoothstep(0.0, 0.5, since); float flare = reached * exp(-max(0.0, since - 0.3) * 0.9);
    colour = mix(colour, vec3(0.115, 0.055, 0.032) * light, min(1.0, mark.b * 1.15) * 0.92);
    float halo = 0.0; for (int k = 0; k < 8; k += 1) { float a = float(k) * 0.785; vec2 off = vec2(cos(a), sin(a) * 0.75) * 0.011; vec4 near = texture2D(on, vAt + off); float s = litOf(near); halo += near.r * smoothstep(0.0, 0.4, s) * exp(-max(0.0, s - 0.3) * 0.9); }
    colour += vec3(1.0, 0.62, 0.18) * halo * 0.075;
    vec3 ink = mix(vec3(0.42, 0.32, 0.22), vec3(0.085, 0.035, 0.03), reached); ink = mix(ink, vec3(1.5, 0.86, 0.26), flare);
    ink += vec3(0.5, 0.3, 0.08) * pow(max(0.0, sin(vAt.x * 9.0 + vAt.y * 5.0 - savageClock * 0.9)), 24.0) * reached;
    colour = mix(colour, ink, mark.r);
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}`,
    side: DoubleSide,
    uniforms,
    vertexShader:
      "varying vec2 vAt; varying vec3 vN; varying vec3 vEye; void main() { vAt = uv; vN = normal; vec4 at = modelViewMatrix * vec4(position, 1.0); vEye = -at.xyz; gl_Position = projectionMatrix * at; }",
  });
  return {
    material,
    read(words) {
      uniforms.read.value = words;
    },
    write(on) {
      uniforms.on.value = on;
      uniforms.written.value = on === null ? 0 : 1;
    },
  };
}

// The edges of many pages, seen from the side.
export const pageEdges = (): ShaderMaterial =>
  new ShaderMaterial({
    fragmentShader: `varying vec2 vAt; ${crackle}
void main() { float leaf = 0.5 + 0.5 * sin(vAt.y * 190.0 + n2_(vec2(vAt.x * 30.0, vAt.y * 4.0)) * 5.0); vec3 c = mix(vec3(0.42, 0.31, 0.17), vec3(0.80, 0.68, 0.46), leaf) * (0.55 + 0.45 * vAt.y);
  gl_FragColor = vec4(c * 0.8, 1.0);
  #include <colorspace_fragment>
}`,
    side: DoubleSide,
    vertexShader: `varying vec2 vAt; void main() { vAt = uv; vec4 at = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    at = instanceMatrix * at;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * at; }`,
  });
