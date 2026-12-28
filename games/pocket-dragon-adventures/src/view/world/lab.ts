import { DoubleSide, type Material, MeshStandardMaterial } from "three";
import type { Group } from "three";

import { readModels } from "../treasures/load.ts";
import { dressed, gemLook, treasureClock } from "../treasures/looks.ts";
import baked from "./data/lab.json" with { type: "json" };
import works from "./data/works.json" with { type: "json" };
import { ancient } from "./ancient.ts";
import { pictured } from "./stone.ts";

// The machinery modelled in Blender: the old incubator, and what stands in Defu's Lair. Each model carries its own colours; on old metal
// the alpha says how far the rust has got, and the rust's edge is found here, dot by dot, so the paint flakes instead of fading.
const noise = `
float speck(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float flake(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(speck(i), speck(i + vec3(1, 0, 0)), f.x), mix(speck(i + vec3(0, 1, 0)), speck(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(speck(i + vec3(0, 0, 1)), speck(i + vec3(1, 0, 1)), f.x), mix(speck(i + vec3(0, 1, 1)), speck(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
const oldMetal = `
{
  float grain_ = flake(vOwn * 34.0) * 0.5 + flake(vOwn * 90.0) * 0.32 + flake(vOwn * 210.0) * 0.18;
  float eaten = vColor.a + (grain_ - 0.5) * 0.62;
  float rust_ = smoothstep(0.44, 0.49, eaten);
  float bare = smoothstep(0.38, 0.41, eaten) * (1.0 - rust_);
  float pit = smoothstep(0.80, 1.0, eaten);
  float scratch = smoothstep(0.80, 0.84, flake(vec3(vOwn.x * 9.0 + vOwn.y * 4.0, vOwn.y * 130.0, vOwn.z * 9.0))) * smoothstep(0.45, 0.6, flake(vOwn * 6.0));
  vec3 rusty = mix(vec3(0.30, 0.095, 0.025), vec3(0.10, 0.030, 0.012), flake(vOwn * 55.0)) * (0.6 + 0.8 * flake(vOwn * 140.0));
  rusty = mix(rusty, vec3(0.022, 0.012, 0.010), pit);
  vec3 painted = mix(vColor.rgb, vec3(0.42, 0.42, 0.40), max(bare * 0.7, scratch * 0.55));
  diffuseColor.rgb = mix(painted * (0.72 + 0.5 * flake(vOwn * 13.0)), rusty, rust_);
  diffuseColor.a = 1.0;
  metalnessFactor = mix(0.42 + 0.35 * bare, 0.04, rust_);
  roughnessFactor = mix(0.40 + 0.25 * grain_, 0.92, rust_);
  totalEmissiveRadiance += diffuseColor.rgb * 0.06;
}`;
const plain = `
#if defined( USE_COLOR_ALPHA )
  diffuseColor.a = 1.0;
#endif`;

// Satin: a soft sheen that slides over the folds as they turn; and dark pearl, whose colour turns with the light.
const satin = `
{
  float lean = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
  totalEmissiveRadiance += diffuseColor.rgb * (0.16 + 0.75 * pow(max(lean, 0.0), 2.2)) + vec3(0.25, 0.9, 0.85) * pow(max(lean, 0.0), 4.0) * 0.25;
  diffuseColor.a = 1.0;
}`;
const pearl = `
{
  float lean = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
  vec3 turning = 0.5 + 0.5 * cos(6.2832 * (lean * 0.8 + vec3(0.62, 0.78, 0.92) + vOwn.y * 0.05));
  totalEmissiveRadiance += diffuseColor.rgb * 0.35 + turning * pow(max(lean, 0.0), 2.6) * 0.20 * step(vColor.r, 0.4);
  diffuseColor.a = 1.0;
  // Beaten iron scales under the lacquer, which is worn through on them here and there.
  vec3 face_ = abs(normalize(cross(dFdx(vOwn), dFdy(vOwn))));
  face_ = pow(max(face_, 0.0), vec3(4.0)); face_ /= dot(face_, vec3(1.0));
  vec3 q = vOwn * ironSpan;
  vec3 iron_ = texture2D(ironMap, q.zy).rgb * face_.x + texture2D(ironMap, q.xz).rgb * face_.y + texture2D(ironMap, q.xy).rgb * face_.z;
  float lum_ = dot(iron_, vec3(0.35, 0.45, 0.2));
  float worn_ = smoothstep(0.03, 0.16, lum_);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.35 + 9.0 * lum_), iron_ * 1.7, 0.45 * worn_ * step(vColor.r, 0.4));
  roughnessFactor = clamp(roughnessFactor + 0.25 * worn_, 0.05, 1.0);
}`;

const makers: Readonly<Record<string, () => MeshStandardMaterial>> = {
  LB_Cloth: () =>
    dressed(
      new MeshStandardMaterial({
        roughness: 0.34,
        side: DoubleSide,
        vertexColors: true,
      }),
      satin,
    ),
  LB_Cut: () => gemLook(false),
  LB_Gem: () =>
    dressed(
      new MeshStandardMaterial({
        envMapIntensity: 2.6,
        flatShading: true,
        metalness: 0.05,
        roughness: 0.2,
        vertexColors: true,
      }),
      ancient,
      {},
      noise,
    ),
  LB_Gold: () =>
    dressed(
      new MeshStandardMaterial({
        envMapIntensity: 3,
        metalness: 0.75,
        roughness: 0.28,
        vertexColors: true,
      }),
      `${plain}
  float warm_ = pow(abs(0.5 + 0.5 * dot(normalize(normal), normalize(vec3(0.35, 0.8, 0.5)))), 2.0);
  totalEmissiveRadiance += diffuseColor.rgb * (0.06 + 0.32 * warm_);`,
    ),
  LB_Stone: () =>
    dressed(
      new MeshStandardMaterial({ roughness: 0.85, vertexColors: true }),
      plain,
    ),
  LB_Dark: () =>
    dressed(
      new MeshStandardMaterial({
        envMapIntensity: 1.8,
        metalness: 0.25,
        roughness: 0.32,
        vertexColors: true,
      }),
      pearl,
      {
        ironMap: { value: pictured(works.scales.map, true) },
        ironSpan: { value: 0.34 },
      },
      "uniform sampler2D ironMap; uniform float ironSpan;",
    ),
  LB_Glow: () =>
    dressed(
      new MeshStandardMaterial({ roughness: 0.5, vertexColors: true }),
      `${plain}\n  totalEmissiveRadiance += vColor.rgb * vColor.a * 1.3;`,
    ),
  LB_Old: () =>
    dressed(
      new MeshStandardMaterial({
        envMapIntensity: 1.6,
        metalness: 0.5,
        roughness: 0.5,
        vertexColors: true,
      }),
      oldMetal,
      {},
      noise,
    ),
  LB_Rubber: () =>
    dressed(
      new MeshStandardMaterial({ roughness: 0.62, vertexColors: true }),
      plain,
    ),
};

const made = new Map<string, MeshStandardMaterial>();
export function labLook(name: string): Material | null {
  const known = made.get(name);
  if (known !== undefined) return known;
  const material = makers[name]?.() ?? null;
  if (material !== null) made.set(name, material);
  return material;
}

// Moves what is alive in them on to `time` (seconds).
export const labClock = treasureClock;

let loading: Promise<ReadonlyMap<string, Group>> | null = null;
export function loadLab(): Promise<ReadonlyMap<string, Group>> {
  loading ??= Promise.all(
    [baked.incubator, baked.props, baked.kart, baked.fortress].map((glb) =>
      readModels(glb, labLook),
    ),
  ).then((sets) => new Map(sets.flatMap((set) => [...set])));
  return loading;
}
