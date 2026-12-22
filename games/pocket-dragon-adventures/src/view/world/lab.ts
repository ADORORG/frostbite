import { type Material, MeshStandardMaterial } from "three";
import type { Group } from "three";

import { readModels } from "../treasures/load.ts";
import { dressed, treasureClock } from "../treasures/looks.ts";
import baked from "./data/lab.json" with { type: "json" };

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

const makers: Readonly<Record<string, () => MeshStandardMaterial>> = {
  LB_Dark: () =>
    dressed(
      new MeshStandardMaterial({
        metalness: 0.2,
        roughness: 0.35,
        vertexColors: true,
      }),
      plain,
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
  loading ??= readModels(baked.incubator, labLook);
  return loading;
}
