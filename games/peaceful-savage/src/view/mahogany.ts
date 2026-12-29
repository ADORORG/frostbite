import type { MeshPhysicalMaterialParameters } from "three";

// Mahogany, as the family's trees are made of it: red brown, its grain running the length of every limb. Wide ribbons of light and dark go
// along it (its fibres lean one way and then the other as it grows), with a quick cross ripple in them, fine fibres and the short dark
// strokes of its pores, and deep furrows between the ridges of an old trunk.
// `vGrain` is where a place is in the limb as if it were straight: round it (x, y, in metres from its middle) and along it (z).
const colour = `
  vec3 g_ = vGrain + 0.018 * vec3(soft_(vWhere_ * 5.0) - 0.5, soft_(vWhere_ * 5.0 + 9.0) - 0.5, 0.0);
  float ribbon_ = soft_(vec3(g_.xy * 30.0, g_.z * 1.1)) * 0.62 + soft_(vec3(g_.xy * 74.0 + 3.0, g_.z * 1.9)) * 0.38;
  ribbon_ = smoothstep(0.26, 0.74, ribbon_);
  float near_ = seen_(vec2(length(g_.xy) * 300.0, g_.z * 40.0));
  float ripple_ = 0.5 + 0.5 * sin(g_.z * 62.0 + 9.0 * soft_(vec3(g_.xy * 14.0, g_.z * 3.0)));
  float fibre_ = mix(0.5, soft_(vec3(g_.xy * 260.0, g_.z * 6.0)), near_);
  float pore_ = smoothstep(0.7, 0.86, soft_(vec3(g_.xy * 330.0 + 5.0, g_.z * 26.0))) * near_;
  float furrow_ = 1.0 - smoothstep(0.02, 0.2, abs(soft_(vec3(g_.xy * 17.0, g_.z * 1.5 + 2.0 * soft_(vec3(g_.xy * 6.0, g_.z * 0.8)))) - 0.5) * 2.0);
  furrow_ *= smoothstep(0.3, 0.62, soft_(vec3(g_.xy * 5.0, g_.z * 0.9 + 4.0)));
  vec3 red_ = mix(vec3(0.075, 0.017, 0.009), mix(vec3(0.27, 0.066, 0.026), vec3(0.56, 0.2, 0.082), smoothstep(0.45, 1.0, ribbon_)), 0.16 + 0.84 * ribbon_);
  red_ *= (0.84 + 0.2 * ripple_ * ribbon_) * (0.74 + 0.52 * fibre_) * (1.0 - 0.55 * pore_) * (1.0 - 0.8 * furrow_);
  float high_ = 0.03 * ribbon_ + 0.035 * fibre_ - 0.05 * pore_ - furrow_;
  diffuseColor.rgb *= red_;`;

export const mahogany: {
  readonly colour: string;
  readonly head: string;
  readonly move: string;
  readonly physical: MeshPhysicalMaterialParameters;
  readonly surface: string;
  readonly vertexHead: string;
} = {
  colour,
  head: "varying vec3 vGrain;",
  // On a plain tube (tube.ts): round it, and how far along.
  move: "vGrain = vec3(0.13 * cos(uv.x * 3.14159), 0.13 * sin(uv.x * 3.14159), uv.y);",
  physical: { clearcoat: 0.3, clearcoatRoughness: 0.34, roughness: 0.5 },
  surface:
    "normal = bent_(normal, high_ * 0.012, 1.0);\n  roughnessFactor = mix(roughnessFactor, 0.95, furrow_) - 0.14 * ribbon_;",
  vertexHead: "varying vec3 vGrain;",
};

// On something turned on a lathe (shapes.ts): its grain runs up it.
export const turnedGrain = {
  key: "turned",
  move: "vGrain = vec3(0.2 * cos(uv.x * 6.28318), 0.2 * sin(uv.x * 6.28318), position.y);",
} as const;
