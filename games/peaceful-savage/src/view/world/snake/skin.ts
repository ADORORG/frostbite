import {
  Color,
  MeshDepthMaterial,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  RGBADepthPacking,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { clock, type Extra, matter } from "../../matter.ts";
import type { Tone } from "../../palette.ts";
import type { Spine } from "./spine.ts";

// What the great snake is made of: rows of scales that lap down its back and broad plates under it, and, grown into it, people: their skin, and
// the cloth they are wrapped in, all of it grey as ash, in brushed strokes. As it is healed it turns to gold from the tail up; Savage
// Vision shows light in the sleepers; and when the tree is lit it fades from the tail, and they are gone home.
export interface SnakeLight {
  // How far up it is gold (0 to 1 and a little over), how far up it has faded, and how much the sleepers glow for Savage Vision.
  readonly gone: { value: number };
  readonly gold: { value: number };
  readonly seen: { value: number };
}
export const snakeLight = (): SnakeLight => ({
  gold: { value: 0 },
  gone: { value: -1 },
  seen: { value: 0 },
});

const colours = {
  ash: new Color("#75778c"),
  deep: new Color("#2a2a3b"),
  gold: new Color("#f3b545"),
  goldDeep: new Color("#a35f14"),
  linen: new Color("#a2a3b8"),
  pale: new Color("#ffe6a4"),
};

// Hung on its spine: each corner carried from the straight body to wherever that part of it lies, and swelling a little as it breathes.
const bendHead = `
attribute float run;
uniform highp sampler2D spine;
uniform vec2 spineSize;
vec3 turned_(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;
const bend = `
  float far_ = clamp((run + position.z) / spineSize.y, 0.0, 1.0) * (spineSize.x - 1.0);
  float at_ = min(floor(far_), spineSize.x - 2.0); float on_ = far_ - at_;
  vec4 here_ = mix(texelFetch(spine, ivec2(int(at_), 0), 0), texelFetch(spine, ivec2(int(at_) + 1, 0), 0), on_);
  vec4 turn_ = normalize(mix(texelFetch(spine, ivec2(int(at_), 1), 0), texelFetch(spine, ivec2(int(at_) + 1, 1), 0), on_));
  float breath_ = 1.0 + 0.022 * sin(savageClock * 1.1 - (run + position.z) * 0.35);
  transformed = here_.xyz + turned_(turn_, vec3(position.xy * here_.w * breath_, 0.0));`;

// The scale a place is under: how far in from its edge (1 in the middle), how far over from its keel, and which one it is.
const scales = `
vec4 scales_(vec2 at) {
  vec4 found = vec4(0.0, 0.0, floor(at));
  for (int k = 1; k >= -1; k--) {
    float row = floor(at.y) + float(k); float over = 0.5 * mod(row, 2.0);
    vec2 off = vec2(fract(at.x + over) - 0.5, at.y - row);
    float edge = 1.0 - pow(pow(abs(off.x) * 1.85, 1.45) + pow(abs(off.y) * 0.96, 1.45), 0.69);
    if (edge > 0.0) { found = vec4(edge, off.x, floor(at.x + over), row); break; }
  }
  return found;
}`;

const making = (bent: boolean): Omit<Extra, "key" | "uniforms"> => ({
  colour: `
  float about_ = vAbout.y; float whose_ = vAbout.z;
  float round_ = atan(vRest.x, vRest.y);
  float body_ = ${bent ? "smoothstep(0.24, 0.16, about_)" : "1.0"};
  float worn_ = ${bent ? "smoothstep(0.82, 0.96, about_)" : "0.0"};
  // Scales, lapping: pointed, keeled, each row set half a scale over and lying on the next; under it, broad plates.
  float under_ = smoothstep(2.0, 2.3, abs(round_));
  vec2 lap_ = vec2(round_ * ${bent ? "7.0" : "5.6"}, -vFar * ${bent ? "8.0" : "7.0"});
  vec4 scale_ = scales_(lap_);
  float plate_ = fract(lap_.y * 0.5);
  float gap_ = mix(smoothstep(0.0, 0.3, scale_.x), smoothstep(0.0, 0.14, plate_) * smoothstep(1.0, 0.96, plate_), under_);
  float keel_ = smoothstep(0.16, 0.0, abs(scale_.y)) * (1.0 - under_);
  float one_ = hash_(vec3(scale_.zw, 3.0));
  float fine_ = seen_(lap_ * 1.2);
  float high_ = (gap_ * (0.7 + 0.3 * scale_.x) + 0.14 * keel_) * fine_ * body_;
  // The sleepers: pores and the weave of their cloth, and folds in it.
  float weave_ = 0.5 + 0.5 * sin(dot(vRest, vec3(310.0, 90.0, 250.0)) + 4.0 * cloud_(vRest * 9.0));
  float fold_ = 0.5 + 0.5 * sin(dot(vRest, vec3(9.0, 5.0, 13.0)) + whose_ * 40.0 + 11.0 * cloud_(vRest * vec3(5.0, 5.0, 2.4) + whose_ * 9.0));
  high_ += worn_ * (0.55 * fold_ + 0.05 * weave_ * seen_(vRest.xy * 60.0)) + (1.0 - body_) * (1.0 - worn_) * 0.12 * cloud_(vRest * 60.0);
  // Drawn as the book is, in long strokes that run with the body.
  float stroke_ = cloud_(vec3(round_ * 5.0, vFar * 1.3, 2.0) + 0.7 * cloud_(vRest * 5.0));
  float gilt_ = 1.0 - smoothstep(goldAt - 0.035, goldAt + 0.01, vFar / spineLong);
  // Dark saddles down its back, as a python has, and every scale a shade of its own.
  float saddle_ = smoothstep(0.42, 0.58, 0.5 + 0.5 * sin(vFar * 2.6 + 1.6 * cloud_(vec3(vFar * 0.7, round_, 5.0))) - 0.22 * abs(round_));
  vec3 trunk_ = mix(deep_, ash_, clamp(0.34 + 0.34 * one_ * fine_ + 0.4 * under_ - 0.3 * saddle_, 0.0, 1.0));
  vec3 who_ = mix(mix(ash_, linen_, 0.45 + 0.3 * sin(whose_ * 61.0)), mix(deep_, ash_, 0.45 + 0.5 * fract(whose_ * 7.31)) * (0.78 + 0.34 * fold_), worn_);
  vec3 grey_ = mix(who_, trunk_, body_) * (0.72 + 0.6 * stroke_);
  vec3 shine_ = mix(goldDeep_, gold_, clamp(0.12 + 0.62 * stroke_ + 0.3 * one_ * body_ - 0.3 * saddle_ * body_ + 0.2 * (1.0 - body_) * (fold_ - 0.4), 0.0, 1.0)); shine_ = mix(shine_, pale_, (1.0 - body_) * (0.06 + 0.2 * stroke_));
  diffuseColor.rgb = mix(grey_, shine_, gilt_) * mix(1.0, mix(0.32, 1.0, gap_), fine_ * body_) * mix(0.16, 1.0, vAbout.x * vAbout.x) * ${bent ? "1.0" : "(1.0 - 0.86 * about_)"};
  if (vFar / spineLong < goneAt && hash_(floor(vRest * 90.0)) > (vFar / spineLong - goneAt) * 14.0 + 1.0) discard;`,
  glow: `
  float rim_ = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.2);
  totalEmissiveRadiance += (1.0 - body_) * seenBy * vec3(0.62, 0.56, 1.1) * (0.1 + 0.9 * rim_) * (0.7 + 0.3 * sin(savageClock * 2.2 + whose_ * 20.0));
  totalEmissiveRadiance += gilt_ * vec3(1.0, 0.62, 0.16) * (0.02 + 0.34 * rim_ + 0.03 * (1.0 - body_));
  float edge_ = abs(vFar / spineLong - goldAt); totalEmissiveRadiance += vec3(1.6, 1.0, 0.35) * smoothstep(0.012, 0.0, edge_) * step(0.001, goldAt);`,
  head: `varying vec3 vAbout; varying float vFar; uniform float goldAt; uniform float goneAt; uniform float seenBy; uniform float spineLong; uniform vec3 ash_, deep_, gold_, goldDeep_, linen_, pale_;${scales}`,
  move: `${bent ? `${bend}\n  vNormal = normalize(normalMatrix * turned_(turn_, normal));` : ""}
  vAbout = about; vFar = ${bent ? "run + position.z" : "spineLong + position.z"};`,
  surface: `
  normal = bent_(normal, high_ * 0.022, 1.0);
  roughnessFactor = mix(0.78, 0.5 + 0.35 * (1.0 - gap_), body_) - 0.1 * gilt_;
  metalnessFactor = 0.6 * gilt_;`,
  vertexHead: `attribute vec3 about; varying vec3 vAbout; varying float vFar; uniform float spineLong;${bent ? bendHead : ""}`,
});

const uniformsOf = (
  light: SnakeLight,
  long: number,
  spine: Spine | null,
): WebGLProgramParametersWithUniforms["uniforms"] => ({
  ash_: { value: colours.ash },
  deep_: { value: colours.deep },
  gold_: { value: colours.gold },
  goldAt: light.gold,
  goldDeep_: { value: colours.goldDeep },
  goneAt: light.gone,
  linen_: { value: colours.linen },
  pale_: { value: colours.pale },
  seenBy: light.seen,
  spineLong: { value: long },
  ...(spine === null
    ? {}
    : {
        spine: { value: spine.texture },
        spineSize: { value: [spine.count, spine.long] },
      }),
});

// The skin of the body, hung on a spine; or (with none) of the head, which is `long` metres from the tail.
export function snakeSkin(
  tone: Tone,
  light: SnakeLight,
  spine: Spine | null,
  long: number,
): MeshStandardMaterial {
  return matter(
    new MeshPhysicalMaterial({
      clearcoat: 0.12,
      clearcoatRoughness: 0.55,
      color: "#ffffff",
      envMapIntensity: 0.7,
      roughness: 0.55,
    }),
    tone,
    {
      ...making(spine !== null),
      key: spine === null ? "snake-head" : "snake-body",
      uniforms: uniformsOf(light, long, spine),
    },
  );
}

// Its shadow, hung on the same spine.
export function snakeShade(spine: Spine): MeshDepthMaterial {
  const shade = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  shade.customProgramCacheKey = () => "savage-snake-shade";
  shade.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      savageClock: clock,
      spine: { value: spine.texture },
      spineSize: { value: [spine.count, spine.long] },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform float savageClock;${bendHead}`,
      )
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${bend}`);
  };
  return shade;
}
