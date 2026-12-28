// Cloth, worked out thread by thread from where a point is on it: waffle knit, twill, fleece, plaid flannel, melton wool and denim. Each is a
// few lines of shader (see `matter.ts`): the height of its weave, its colour darkened by that, and the light bent by it; and it fades to a
// plain tone where a thread is smaller than a dot, or it would shimmer.
export interface Weave {
  readonly colour: string;
  readonly head?: string;
  readonly sheen?: number;
  readonly surface: string;
}

// Small ridges and pits of a waffle knit, sixteen to a hand's width.
const waffle: Weave = {
  colour: `
  vec2 w_ = vUv * vec2(15.0, 15.0);
  float fine_ = seen_(w_);
  vec2 cell_ = abs(fract(w_) - 0.5) * 2.0;
  float high_ = max(smoothstep(0.35, 0.95, cell_.x), smoothstep(0.35, 0.95, cell_.y));
  diffuseColor.rgb *= mix(0.9, 0.72 + 0.36 * high_, fine_) * (0.93 + 0.14 * cloud_(vRest * 26.0));`,
  surface: "normal = bent_(normal, high_ * 0.0011 * fine_, 1.0);",
};
const twill: Weave = {
  colour: `
  vec2 w_ = vUv * 44.0;
  float fine_ = seen_(w_);
  float high_ = 0.5 + 0.5 * sin((w_.x + w_.y) * 6.2832);
  diffuseColor.rgb *= mix(0.94, 0.82 + 0.24 * high_, fine_) * (0.86 + 0.28 * cloud_(vRest * 14.0));`,
  surface: "normal = bent_(normal, high_ * 0.00028 * fine_, 1.0);",
};
const fleece: Weave = {
  colour: `
  float high_ = cloud_(vRest * 210.0);
  diffuseColor.rgb *= 0.86 + 0.26 * high_;`,
  sheen: 0.9,
  surface: "normal = bent_(normal, high_ * 0.0016, 1.0);",
};
const flannel: Weave = {
  colour: `
  vec2 w_ = vUv * 90.0;
  float fine_ = seen_(w_);
  float high_ = 0.5 + 0.25 * sin(w_.x * 6.2832) + 0.25 * sin(w_.y * 6.2832);
  diffuseColor.rgb *= mix(0.95, 0.86 + 0.2 * high_, fine_) * (0.9 + 0.2 * cloud_(vRest * 30.0));
  // A plaid: broad bands both ways, darker where they cross, and a thin bright line between them.
  vec2 p_ = abs(fract(vUv * 2.0) - 0.5);
  float band_ = 0.5 * (smoothstep(0.2, 0.19, p_.x) + smoothstep(0.2, 0.19, p_.y));
  float thin_ = max(line_(p_.x - 0.38, 0.012), line_(p_.y - 0.38, 0.012));
  diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.45 * band_), trim * vColor.r, thin_ * 0.75);`,
  head: "uniform vec3 trim;",
  surface: "normal = bent_(normal, high_ * 0.00012 * fine_, 1.0);",
};
// Thick felted wool, for coats and jackets.
const melton: Weave = {
  colour: `
  float high_ = cloud_(vRest * 260.0);
  diffuseColor.rgb *= (0.84 + 0.24 * high_) * (0.92 + 0.16 * cloud_(vRest * 18.0));`,
  sheen: 0.35,
  surface: "normal = bent_(normal, high_ * 0.0008, 1.0);",
};
const denim: Weave = {
  colour: `
  vec2 w_ = vUv * vec2(70.0, 70.0);
  float fine_ = seen_(w_);
  float high_ = 0.5 + 0.5 * sin((w_.x + w_.y * 0.5) * 6.2832);
  float worn_ = cloud_(vRest * 9.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.68, 0.76) * vColor.r, mix(0.12, 0.3 * high_, fine_) + 0.25 * smoothstep(0.52, 0.72, worn_));`,
  sheen: 0.15,
  surface: "normal = bent_(normal, high_ * 0.0003 * fine_, 1.0);",
};

export const weaves = {
  denim,
  flannel,
  fleece,
  melton,
  twill,
  waffle,
} as const;
export type WeaveName = keyof typeof weaves;
