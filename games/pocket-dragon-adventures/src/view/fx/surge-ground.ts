import {
  AdditiveBlending,
  CustomBlending,
  DoubleSide,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  type Color,
  Vector3,
} from "three";

import baked from "../world/data/char.json" with { type: "json" };
import { heightAt } from "../world/relief.ts";
import { pictured } from "../world/stone.ts";

// What the power does to the ground and the air about the dragon: the floor splits, outward from its paws, and light comes up through the
// cracks; streams of it wind in across the floor and up into its chest, then burst up round it in a rising coil; and as it comes down a
// ring of it runs out over the ground.
export const surgeWide = 3.1;

export interface SurgeUniforms {
  readonly clock: { value: number };
  readonly tint: { value: Color };
  // How far the floor has split (0 to 1), how hot the light in the cracks is, how far out the ring has run (metres) and how strong it is.
  readonly split: { value: number };
  readonly heat: { value: number };
  readonly ring: { value: number };
  readonly ringing: { value: number };
  // The streams: how much of them shows as they come in, and as they rise.
  readonly inward: { value: number };
  readonly rising: { value: number };
}

export function splitFloor(uniforms: SurgeUniforms): {
  readonly mesh: Mesh;
  // Lays it over the floor's own bumps where the dragon stands.
  readonly lay: (at: Vector3) => void;
} {
  const shape = new PlaneGeometry(surgeWide * 2, surgeWide * 2, 44, 44).rotateX(
    -Math.PI / 2,
  );
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      blendDst: OneMinusSrcAlphaFactor,
      blendSrc: OneFactor,
      blending: CustomBlending,
      depthWrite: false,
      fragmentShader: `
varying vec2 vAt;
uniform sampler2D charred; uniform vec3 tint;
uniform float clock; uniform float split; uniform float heat; uniform float ring; uniform float ringing;
void main() {
  float r = length(vAt);
  vec4 tile = texture2D(charred, vAt * 0.34 + 0.37);
  vec4 fine = texture2D(charred, vAt * 0.83 + 0.11);
  // It splits outward, some ways further than others.
  float a = atan(vAt.y, vAt.x);
  float reach = split * (2.0 + 0.55 * sin(a * 3.0 + 1.0) + 0.45 * sin(a * 7.0 + 4.0)) + 0.35 * (tile.g - 0.5) * split;
  float here = 1.0 - smoothstep(reach - 0.55, reach, r);
  float crack = max(pow(max(tile.b, 0.0), 2.6), 0.55 * pow(max(fine.b, 0.0), 3.4)) * here;
  float beat = 0.72 + 0.28 * sin(clock * 13.0 - r * 7.0);
  float under = exp(-r * 1.5) * here;
  vec3 light = tint * (crack * (1.7 + 1.3 * exp(-r * 1.2)) * beat + under * 0.32 * (0.6 + 0.8 * tile.r)) * heat;
  light += vec3(1.0, 0.94, 0.84) * pow(max(crack, 0.0), 2.4) * heat * 0.9 * exp(-r * 0.8);
  // The ring that runs out from its landing.
  float edge = r - ring;
  float wall = exp(-edge * edge * 60.0) + 0.45 * exp(-max(0.0, -edge) * 3.4) * step(edge, 0.0) * (0.4 + 0.6 * tile.g);
  light += tint * wall * ringing * (0.8 + 0.8 * tile.b);
  // Scorched along the breaks.
  float dark = here * (0.42 * pow(max(tile.b, 0.0), 0.7) + 0.16 * exp(-r)) * min(1.0, split * 2.0) * (1.0 - smoothstep(1.7, 2.6, r));
  float fade = 1.0 - smoothstep(${(surgeWide - 0.5).toFixed(2)}, ${surgeWide.toFixed(2)}, r);
  gl_FragColor = vec4(light * fade, dark * fade);
}`,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      transparent: true,
      uniforms: {
        ...uniforms,
        charred: { value: pictured(baked.char, false, true) },
      },
      vertexShader: `
varying vec2 vAt;
void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    }),
  );
  mesh.name = "split";
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  const at = shape.getAttribute("position");
  return {
    lay(where) {
      for (let i = 0; i < at.count; i += 1)
        at.setY(
          i,
          heightAt(where.x + at.getX(i), where.z + at.getZ(i)) + 0.016,
        );
      at.needsUpdate = true;
    },
    mesh,
  };
}

const ribbons = 14;
const along = 44;

// Ribbons of light: `u` runs along each, and the shader winds them.
export function streams(uniforms: SurgeUniforms): Mesh {
  const shape = new PlaneGeometry(1, 1, along, ribbons * 2 - 1);
  const at = shape.getAttribute("position");
  const own = shape.getAttribute("uv");
  for (let i = 0; i < at.count; i += 1) {
    const row = Math.floor(i / (along + 1));
    // Two rows to a ribbon: its edges.
    own.setXY(i, (i % (along + 1)) / along, row % 2 === 0 ? -1 : 1);
    at.setXYZ(i, Math.floor(row / 2), 0, 0);
  }
  const index = shape.getIndex();
  // The rows between one ribbon and the next join nothing.
  if (index !== null)
    shape.setIndex(
      Array.from(index.array).filter(
        (_, i) => Math.floor(i / (along * 6)) % 2 === 0,
      ),
    );
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `
varying float vU; varying float vSide; varying float vShow; varying float vSeed;
uniform vec3 tint; uniform float clock;
void main() {
  float core = exp(-vSide * vSide * 9.0);
  float air = exp(-vSide * vSide * 2.2);
  float ends = smoothstep(0.0, 0.16, vU) * (1.0 - smoothstep(0.72, 1.0, vU));
  float run = 0.45 + 0.55 * pow(abs(0.5 + 0.5 * sin(vU * 21.0 - clock * 17.0 + vSeed * 9.0)), 2.0);
  gl_FragColor = vec4((tint * air * 0.75 + vec3(1.0, 0.95, 0.88) * core * 0.7) * ends * run * vShow, 1.0);
}`,
      side: DoubleSide,
      transparent: true,
      uniforms: { ...uniforms },
      vertexShader: `
varying float vU; varying float vSide; varying float vShow; varying float vSeed;
uniform float clock; uniform float inward; uniform float rising;
float roll(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
vec3 way(float k, float u) {
  float seed = roll(k + 1.0);
  float a = k * 2.399 + seed;
  // In along the floor, winding, and up to its chest.
  float t = u;
  float r = mix(2.7 + 0.9 * seed, 0.06, pow(max(t, 0.0), 0.7));
  float turn = a + 2.6 * t * t + clock * 0.9;
  vec3 low = vec3(cos(turn) * r, 0.05 + 0.12 * sin(t * 9.0 + k + clock * 3.0) * (1.0 - t) + 0.42 * pow(max(t, 0.0), 3.0), sin(turn) * r);
  // Out from under it and up, in a coil.
  float climb = u * (1.5 + 1.5 * seed);
  float coil = a + u * (4.2 + 2.0 * seed) - clock * (3.4 + 1.6 * seed);
  float wide = (0.62 + 0.38 * seed) * (0.72 + 0.5 * sin(u * 3.0 + k)) + 0.12 * sin(clock * 5.0 + k);
  vec3 high = vec3(cos(coil) * wide, climb, sin(coil) * wide);
  return mix(low, high, step(inward, rising));
}
void main() {
  float k = position.x;
  vU = uv.x; vSide = uv.y; vSeed = roll(k + 5.0);
  vShow = max(inward, rising);
  // Each comes and goes in its own time.
  vShow *= smoothstep(0.15, 0.5, sin(clock * (2.4 + 2.0 * vSeed) + k * 2.0) * 0.5 + 0.62);
  vec4 here = modelViewMatrix * vec4(way(k, uv.x), 1.0);
  vec4 next = modelViewMatrix * vec4(way(k, min(1.0, uv.x + 0.02) + 0.001), 1.0);
  vec2 run = next.xy - here.xy;
  run = length(run) > 1e-5 ? normalize(run) : vec2(1.0, 0.0);
  float thick = (0.012 + 0.02 * vSeed) * (1.0 - 0.55 * uv.x);
  here.xy += vec2(-run.y, run.x) * uv.y * thick;
  gl_Position = projectionMatrix * here;
}`,
    }),
  );
  mesh.name = "streams";
  mesh.renderOrder = 12;
  mesh.frustumCulled = false;
  return mesh;
}
