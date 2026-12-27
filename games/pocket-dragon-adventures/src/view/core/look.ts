import {
  AdditiveBlending,
  Color,
  type Material,
  MeshStandardMaterial,
  ShaderMaterial,
  type Texture,
  Vector3,
} from "three";

import baked from "../world/data/core.json" with { type: "json" };
import { pictured } from "../world/stone.ts";
import { heartAt, knuckle } from "./shape.ts";

// How the relic core looks: blackened bronze, scale and horn, lit from within. One set of numbers (`Living`) drives all of it: how hot the
// heart is and where it is in its beat, how far in from the rim the power has run and in what colour, how far out the fire has come, how
// far the talons have opened, and the arcs and the shock of the great flash.
export interface Living {
  readonly time: { value: number };
  readonly heat: { value: number };
  readonly beat: { value: number };
  // Out of 1 at the heart and 0 at the rim: the power has run in this far, and the fire has come out as far as here (2 for not at all).
  readonly reach: { value: number };
  readonly blaze: { value: number };
  // How bright the runes and the flash of each ring are, from the outer in.
  readonly runes: { value: Vector3 };
  readonly flash: { value: Vector3 };
  // The colour of the power in the outer ring and in the rest, and of the heart.
  readonly outer: { value: Color };
  readonly inner: { value: Color };
  readonly heart: { value: Color };
  readonly open: { value: number };
  readonly arcs: { value: number };
  readonly shock: { value: number };
}

export const living = (): Living => ({
  arcs: { value: 0 },
  beat: { value: 0 },
  blaze: { value: 2 },
  flash: { value: new Vector3() },
  heart: { value: new Color("#ff2a18") },
  heat: { value: 0.2 },
  inner: { value: new Color("#ff5a1a") },
  open: { value: 0 },
  outer: { value: new Color("#ff5a1a") },
  reach: { value: 0 },
  runes: { value: new Vector3() },
  shock: { value: -1 },
  time: { value: 0 },
});

// Joins our lines onto a standard material: `vertex` after the position is known, `glow` where it adds its own light.
function joined(
  material: MeshStandardMaterial,
  uniforms: Living & Record<string, { value: unknown }>,
  declared: string,
  vertex: string,
  glow: string,
  start = "",
): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const shared = `
uniform float time; uniform float heat; uniform float beat; uniform float reach; uniform float blaze; uniform vec3 runes; uniform vec3 flash;
uniform vec3 outer; uniform vec3 inner; uniform vec3 heart; uniform float open;
varying vec3 vCore; varying vec3 vHeart;
${declared}
`;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", `${shared}\nvoid main() {`)
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>\n${start}`,
      )
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${vertex}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
  vCore = position;
  vHeart = (modelViewMatrix * vec4(0.0, 0.0, ${heartAt.toFixed(3)}, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${shared}\nvoid main() {`)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n${glow}`,
      );
  };
  return material;
}

// The heart's light falling on whatever is round it.
const heartLight = `
  vec3 toHeart = vHeart + vViewPosition;
  float farOff = length(toHeart);
  float fall = heat * (0.45 + 0.75 * beat) / (1.0 + 14.0 * farOff * farOff);
  totalEmissiveRadiance += (diffuseColor.rgb + 0.02) * heart * fall * 7.0 * max(0.0, dot(normal, toHeart / farOff) * 0.75 + 0.25);
`;

let pictures: {
  readonly light: Texture;
  readonly map: Texture;
  readonly normalMap: Texture;
  readonly roughnessMap: Texture;
} | null = null;
const picturesOf = () =>
  (pictures ??= {
    light: pictured(baked.light, false, false),
    map: pictured(baked.map, true, false),
    normalMap: pictured(baked.normalMap, false, false),
    roughnessMap: pictured(baked.roughnessMap, false, false),
  });

// The rings. The picture's own light says where the power runs (red), how far along its way in (green) and where the runes are (blue).
export function forged(now: Living): MeshStandardMaterial {
  const { light, ...maps } = picturesOf();
  return joined(
    new MeshStandardMaterial({ ...maps, metalness: 0.42 }),
    { ...now, coreLight: { value: light } },
    "uniform sampler2D coreLight;",
    "",
    `
  vec3 lit = texture2D(coreLight, vMapUv).rgb;
  float flow = 1.0 - length(vCore.xy) / 1.1;
  float ring = flow < 0.31 ? 0.0 : flow < 0.63 ? 1.0 : 2.0;
  vec3 mine = ring < 0.5 ? outer : inner;
  float lamp = ring < 0.5 ? runes.x : ring < 1.5 ? runes.y : runes.z;
  float burst = ring < 0.5 ? flash.x : ring < 1.5 ? flash.y : flash.z;
  float held = 1.0 - smoothstep(reach - 0.012, reach + 0.012, flow);
  float head = exp(-pow(abs((flow - reach) * 26.0), 2.0)) * step(0.001, reach) * step(reach, 0.999);
  float run = 0.62 + 0.38 * sin(flow * 44.0 - time * 6.5) * (0.7 + 0.3 * sin(flow * 17.0 - time * 3.1));
  // Asleep, only embers deep in the channels; awake, light running in; at the last, fire coming out.
  vec3 glow = vec3(0.55, 0.045, 0.012) * (0.16 + 0.12 * sin(time * 1.3 + flow * 9.0)) * (1.0 - held);
  glow += mine * held * run * 2.3 + (mine * 0.5 + vec3(0.9, 0.75, 0.55)) * head * 3.2;
  float fire = smoothstep(blaze - 0.05, blaze + 0.02, flow);
  float lick = 0.7 + 0.3 * sin(flow * 38.0 + time * 11.0) * sin(time * 7.0 + vCore.x * 9.0);
  float front = exp(-pow(abs((flow - blaze) * 13.0), 2.0));
  glow = mix(glow, mix(vec3(1.0, 0.20, 0.03), vec3(1.0, 0.66, 0.22), lick) * 3.4, fire) + vec3(1.0, 0.86, 0.6) * front * 5.0;
  totalEmissiveRadiance += lit.r * glow;
  // Runes, a light going round them.
  float round_ = atan(vCore.y, vCore.x);
  float turn_ = 0.55 + 0.45 * pow(max(0.5 + 0.5 * cos(round_ - time * 1.1), 0.0), 3.0);
  totalEmissiveRadiance += lit.b * (mix(vec3(0.05, 0.02, 0.008), mix(mine, vec3(1.0, 0.7, 0.3), 0.55) * 2.6 * turn_, lamp) + vec3(1.0, 0.8, 0.5) * fire * 2.0);
  // Heat spilling over the edges of what is lit, and the flash as a ring goes home.
  totalEmissiveRadiance += diffuseColor.rgb * (mine * held * 0.10 + vec3(1.0, 0.35, 0.08) * fire * 0.45) + (lit.r * 3.0 + diffuseColor.rgb * 1.6) * mix(mine, vec3(1.0, 0.9, 0.75), 0.5) * burst;
${heartLight}`,
  );
}

const swing = `
  // Opening swings each talon back about its knuckle.
  float turned = open * (1.0 + 0.04 * sin(time * 31.0 + way.x * 9.0) * step(open, 0.2));
  float c0 = cos(turned); float s0 = sin(turned);
`;
// The talons: old black horn, ringed and scored, worn pale along the keel and at the point.
export const horned = (now: Living): MeshStandardMaterial =>
  joined(
    new MeshStandardMaterial({
      color: "#ffffff",
      metalness: 0.12,
      roughness: 0.42,
    }),
    { ...now },
    "",
    `
  float o = dot(position.xy, way) - ${knuckle.out.toFixed(3)};
  float z0 = position.z - ${knuckle.up.toFixed(3)};
  float side = dot(position.xy, vec2(-way.y, way.x));
  vec2 out_ = way * (${knuckle.out.toFixed(3)} + c0 * o + s0 * z0) + vec2(-way.y, way.x) * side;
  transformed = vec3(out_, ${knuckle.up.toFixed(3)} + c0 * z0 - s0 * o);
  vAlong = along; vRound = uv.x;`,
    heartLight,
    `${swing}
  float no = dot(normal.xy, way);
  float ns = dot(normal.xy, vec2(-way.y, way.x));
  objectNormal = vec3(way * (c0 * no + s0 * normal.z) + vec2(-way.y, way.x) * ns, c0 * normal.z - s0 * no);`,
  );

export function hornColours(material: MeshStandardMaterial): void {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    const noise = `
float grain(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(41.0, 289.0)), dot(i + vec2(1.0, 0.0), vec2(41.0, 289.0)), dot(i + vec2(0.0, 1.0), vec2(41.0, 289.0)), dot(i + 1.0, vec2(41.0, 289.0)))) * 45758.5);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }`;
    shader.vertexShader = shader.vertexShader.replace(
      "void main() {",
      "attribute vec2 way; attribute float along; varying float vAlong; varying float vRound;\nvoid main() {",
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        `varying float vAlong; varying float vRound;\n${noise}\nvoid main() {`,
      )
      .replace(
        "#include <map_fragment>",
        `
  float streak = grain(vec2(vRound * 26.0, vAlong * 5.0)) * 0.6 + grain(vec2(vRound * 60.0, vAlong * 14.0)) * 0.4;
  float rings_ = pow(abs(sin(vAlong * 26.0)), 6.0) * (1.0 - vAlong);
  float keel = pow(max(0.0, cos(vRound * 6.2832)), 10.0);
  vec3 horn = mix(vec3(0.030, 0.021, 0.018), vec3(0.115, 0.075, 0.052), streak);
  horn = mix(horn, vec3(0.33, 0.24, 0.15), clamp(keel * 0.75 + rings_ * 0.4, 0.0, 1.0) * (0.55 + 0.45 * streak));
  horn = mix(horn, vec3(0.62, 0.50, 0.36), smoothstep(0.72, 1.0, vAlong) * (0.65 + 0.35 * streak));
  diffuseColor.rgb *= horn;`,
      );
  };
}

// The heart: a wet skin over something curled up asleep, its vessels full of light.
export const fleshed = (now: Living): MeshStandardMaterial =>
  joined(
    new MeshStandardMaterial({
      color: "#1c0508",
      metalness: 0,
      roughness: 0.24,
    }),
    { ...now },
    `varying vec3 vLook;
float cell(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float mist(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cell(i), cell(i + vec3(1, 0, 0)), f.x), mix(cell(i + vec3(0, 1, 0)), cell(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(cell(i + vec3(0, 0, 1)), cell(i + vec3(1, 0, 1)), f.x), mix(cell(i + vec3(0, 1, 1)), cell(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float vessel(vec3 p, float w) { float n = mist(p) * 0.65 + mist(p * 2.3 + 5.0) * 0.35; return 1.0 - smoothstep(0.0, w, abs(n - 0.5)); }`,
    `
  // Two beats, the second softer, that swell it from the bottom up.
  transformed *= 1.0 + 0.055 * beat * (0.8 + 0.4 * sin(position.y * 9.0));
  vLook = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - position;`,
    `
  vec3 into = -normalize(vLook);
  vec3 q = vCore / 0.2;
  // What sleeps inside, seen through the skin: a curled back, a head tucked in to a tail.
  vec3 deep = q + into * 0.75;
  float sway = 0.06 * sin(time * 0.9);
  vec2 c = vec2(deep.x * cos(sway) - deep.y * sin(sway), deep.x * sin(sway) + deep.y * cos(sway));
  float bend = atan(c.y, c.x);
  float back = abs(length(c * vec2(1.0, 0.86)) - 0.47) - 0.13 * smoothstep(-3.0, 1.6, bend);
  float skull = length((c - vec2(0.30, 0.40)) * vec2(0.8, 1.0)) - 0.21;
  float snout = length((c - vec2(0.10, 0.27)) * vec2(0.75, 1.2)) - 0.12;
  float asleep = 1.0 - smoothstep(-0.05, 0.12, min(back, min(skull, snout)));
  float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
  float big = vessel(vCore * 9.0, 0.045);
  float small = vessel(vCore * 21.0 + 3.0, 0.07);
  float cloud = mist(deep * 2.4 + vec3(0.0, time * 0.12, 0.0));
  float warm = heat * (0.30 + 0.85 * beat);
  vec3 hot = mix(heart, vec3(1.0, 0.80, 0.45), clamp(heat - 0.55, 0.0, 1.0));
  vec3 inside = hot * warm * (0.35 + 0.9 * pow(max(facing, 0.0), 1.6)) * (0.55 + 0.7 * cloud);
  inside *= mix(1.0, 0.10, asleep * (1.0 - 0.5 * clamp(heat - 0.8, 0.0, 1.0)));
  inside *= 1.0 - 0.55 * small;
  totalEmissiveRadiance += inside * 2.4 + hot * big * (0.10 + 1.7 * warm) + hot * pow(max(1.0 - facing, 0.0), 3.0) * (0.12 + 0.9 * warm);`,
  );

// The air in front of it: its glow, the arcs that jump while the power gathers, and the ring of the great flash.
export const auraShader = (now: Living): Material =>
  new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fragmentShader: `
varying vec2 vAt;
uniform float time; uniform float heat; uniform float beat; uniform float arcs; uniform float shock; uniform vec3 heart; uniform vec3 inner;
float h1(float n) { return fract(sin(n * 78.233) * 43758.5453); }
float wave(float x, float k) { float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i + k), h1(i + 1.0 + k), f) - 0.5; }
void main() {
  float r = length(vAt);
  float a = atan(vAt.y, vAt.x);
  float edge = 1.0 - smoothstep(1.2, 1.6, r);
  vec3 light = heart * heat * (0.35 + 0.8 * beat) * (0.55 * exp(-r * 5.0) + 0.10 * exp(-r * 1.8));
  if (arcs > 0.001) for (int k = 0; k < 7; k += 1) {
    float n = float(k);
    float beatOf = floor(time * (11.0 + n));
    float on = step(0.35, h1(beatOf * 1.7 + n * 9.1));
    float from = h1(beatOf + n * 3.3) * 6.2832;
    float path = from + (r - 0.2) * 2.2 * (h1(beatOf + n) - 0.5) + 0.42 * wave(r * 9.0, beatOf + n * 17.0) + 0.16 * wave(r * 27.0, beatOf * 2.0 + n);
    float off = abs(mod(a - path + 3.14159, 6.28318) - 3.14159) * r;
    float span = smoothstep(0.18, 0.26, r) * (1.0 - smoothstep(0.55 + 0.5 * h1(beatOf + n * 5.0), 0.75 + 0.5 * h1(beatOf + n * 5.0), r));
    light += (vec3(1.0, 0.92, 0.85) * 0.0028 / (off + 0.0024) + inner * 0.016 / (off + 0.03)) * on * span * arcs;
  }
  if (shock >= 0.0) {
    float ring = exp(-pow(abs((r - shock * 1.7) * 16.0), 2.0)) * max(0.0, 1.0 - shock);
    light += (vec3(1.0, 0.85, 0.6) * ring * 1.6) + vec3(1.0, 0.75, 0.5) * exp(-r * 2.2) * pow(max(0.0, 1.0 - shock), 3.0) * 1.4;
  }
  gl_FragColor = vec4(light * edge, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    toneMapped: false,
    transparent: true,
    uniforms: { ...now },
    vertexShader: `
varying vec2 vAt;
void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  });
