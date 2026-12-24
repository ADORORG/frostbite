import { Color, MeshPhysicalMaterial, MeshStandardMaterial } from "three";

import type { HeroId } from "../../rules/constants.ts";
import { matter } from "../matter.ts";
import type { Tone } from "../palette.ts";
import { jacketShader } from "./maridium.ts";

// The cloth each of them wears, worked out thread by thread from where a point is on the cloth: Daddy's waffle-knit henley and twill
// trousers, Mama's satin with its gold, Kai's star-and-moon flannel, Zora's fleece.
const colourOf = (name: string) => ({ value: new Color(name) });

const cloth = (
  tone: Tone,
  key: string,
  colour: string,
  extra: {
    readonly colour: string;
    readonly glow?: string;
    readonly head?: string;
    readonly rough?: number;
    readonly sheen?: number;
    readonly soft?: string;
    readonly surface: string;
  },
): MeshStandardMaterial =>
  matter(
    new MeshPhysicalMaterial({
      color: colour,
      roughness: extra.rough ?? 0.92,
      sheen: extra.sheen ?? 0.5,
      sheenColor: extra.soft ?? colour,
      sheenRoughness: 0.55,
      side: 2,
      vertexColors: true,
    }),
    tone,
    {
      colour: extra.colour,
      ...(extra.glow === undefined ? {} : { glow: extra.glow }),
      ...(extra.head === undefined ? {} : { head: extra.head }),
      key: `cloth-${key}`,
      laid: true,
      surface: extra.surface,
      uniforms: { trim: colourOf("#e2ad47") },
    },
  );

// Small ridges and pits of a waffle knit, sixteen to a hand's width.
const waffle = {
  colour: `
  vec2 w_ = vUv * vec2(15.0, 15.0);
  float fine_ = seen_(w_);
  vec2 cell_ = abs(fract(w_) - 0.5) * 2.0;
  float high_ = max(smoothstep(0.35, 0.95, cell_.x), smoothstep(0.35, 0.95, cell_.y));
  diffuseColor.rgb *= mix(0.9, 0.72 + 0.36 * high_, fine_) * (0.93 + 0.14 * cloud_(vRest * 26.0));`,
  surface: "normal = bent_(normal, high_ * 0.0011 * fine_, 1.0);",
};
const twill = {
  colour: `
  vec2 w_ = vUv * 44.0;
  float fine_ = seen_(w_);
  float high_ = 0.5 + 0.5 * sin((w_.x + w_.y) * 6.2832);
  diffuseColor.rgb *= mix(0.94, 0.82 + 0.24 * high_, fine_) * (0.86 + 0.28 * cloud_(vRest * 14.0));`,
  surface: "normal = bent_(normal, high_ * 0.00028 * fine_, 1.0);",
};
const fleece = {
  colour: `
  float high_ = cloud_(vRest * 210.0);
  diffuseColor.rgb *= 0.86 + 0.26 * high_;`,
  sheen: 0.9,
  surface: "normal = bent_(normal, high_ * 0.0016, 1.0);",
};
const flannel = {
  colour: `
  vec2 w_ = vUv * vec2(90.0, 90.0);
  float fine_ = seen_(w_);
  float high_ = 0.5 + 0.25 * sin(w_.x * 6.2832) + 0.25 * sin(w_.y * 6.2832);
  diffuseColor.rgb *= mix(0.95, 0.86 + 0.2 * high_, fine_) * (0.9 + 0.2 * cloud_(vRest * 30.0));
  float gold_ = night_(vUv);
  diffuseColor.rgb = mix(diffuseColor.rgb, trim * 0.8 * vColor.r, gold_);`,
  glow: "totalEmissiveRadiance += trim * gold_ * 0.05;",
  // Stars and crescent moons, scattered and turned: one to each cell of the cloth.
  head: `uniform vec3 trim;
float night_(vec2 at) {
  vec2 p = at * 2.0; vec2 i = floor(p); vec2 c = mod(i, 2.0);
  float n = hash_(vec3(c, 3.0)), m = hash_(vec3(c, 9.0));
  vec2 q = fract(p) - vec2(0.36 + 0.28 * n, 0.36 + 0.28 * m);
  float turn = (n + m) * 6.28; q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q;
  float w = fwidth(at.x) * 2.0 + 0.004;
  if (c.x + c.y == 1.0) return smoothstep(w, -w, length(q) - 0.17) * smoothstep(-w, w, length(q - vec2(0.075, 0.03)) - 0.145);
  float a = atan(q.y, q.x); float s = 0.075 + 0.1 * pow(0.5 + 0.5 * cos(a * 5.0), 1.6);
  return smoothstep(w, -w, length(q) - s);
}`,
  surface: "normal = bent_(normal, high_ * 0.00012 * fine_, 1.0);",
};

// Mama's satin, its sheen sliding over the folds. Her skirt is laid from waist (1) to hem (0), its border gold.
const satin = (border: boolean) => ({
  colour: `
  float weave_ = soft_(vRest * vec3(700.0, 190.0, 700.0)) * 0.5 + soft_(vRest * 50.0) * 0.5;
  diffuseColor.rgb *= 0.84 + 0.3 * weave_;
  float gold_ = 0.0;
  ${
    border
      ? `float v_ = vUv.y; float zig = abs(fract(vUv.x * 34.0) - 0.5) * 2.0; float leaf = abs(fract(vUv.x * 17.0) - 0.5) * 2.0;
  gold_ = max(line_(v_ - 0.012, 0.012), max(line_(v_ - 0.045, 0.004), line_(v_ - 0.15, 0.004)));
  gold_ = max(gold_, line_(v_ - 0.066 - zig * 0.028, 0.005));
  gold_ = max(gold_, line_(v_ - 0.105 - leaf * leaf * 0.03, 0.0035));
  gold_ = max(gold_, line_(v_ - 0.172 - leaf * 0.012, 0.0025));`
      : `vec2 w_ = vec2(vUv.x * 26.0, vUv.y * 5.5); w_.x += 0.5 * mod(floor(w_.y), 2.0);
  vec2 q_ = abs(fract(w_) - 0.5); gold_ = line_(q_.x + q_.y - 0.3, 0.035) * 0.8 * seen_(w_);`
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, trim * vColor.r, gold_);`,
  glow: `
  {
    float lean_ = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
    totalEmissiveRadiance += diffuseColor.rgb * (0.03 + 0.3 * pow(lean_, 2.0)) + diffuseColor.rgb / (max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) + 0.02) * pow(lean_, 4.5) * 0.066 + trim * gold_ * 0.08;
  }`,
  head: "uniform vec3 trim;",
  rough: 0.5,
  sheen: 1,
  soft: "#2fb9bd",
  surface:
    "roughnessFactor = mix(roughnessFactor, 0.28, gold_); metalnessFactor = mix(metalnessFactor, 0.9, gold_);",
});

export interface Cloths {
  readonly bottom: MeshStandardMaterial;
  readonly jacket: MeshStandardMaterial;
  readonly top: MeshStandardMaterial;
}

export function clothsOf(
  hero: HeroId,
  tone: Tone,
  shine: { value: number },
): Cloths {
  const jacket = matter(
    new MeshPhysicalMaterial({
      clearcoat: 0.2,
      clearcoatRoughness: 0.5,
      roughness: 0.66,
      sheen: 0.12,
      sheenColor: "#8d7bd0",
      side: 2,
      vertexColors: true,
    }),
    tone,
    jacketShader(hero, shine),
  );
  const wear: Readonly<Record<HeroId, () => Omit<Cloths, "jacket">>> = {
    ali: () => ({
      bottom: cloth(tone, "twill", "#4a4e36", { ...twill, sheen: 0.25 }),
      top: cloth(tone, "waffle", "#94958f", waffle),
    }),
    heerah: () => ({
      bottom: cloth(tone, "skirt", "#0a7a74", satin(true)),
      top: cloth(tone, "bodice", "#0d8b83", satin(false)),
    }),
    kai: () => ({
      bottom: cloth(tone, "flannel", "#22356f", flannel),
      top: cloth(tone, "flannel", "#22356f", flannel),
    }),
    zora: () => ({
      bottom: cloth(tone, "fleece", "#b39bdc", fleece),
      top: cloth(tone, "fleece", "#b9a2e2", fleece),
    }),
  };
  return { jacket, ...wear[hero]() };
}

// Things sewn on: ribbed knit (its ribs counted along each cuff), plain cloth, metal, leather, and what shines (buttons, beads).
export function sewn(
  tone: Tone,
): Readonly<Record<string, MeshStandardMaterial>> {
  const knit = matter(
    new MeshPhysicalMaterial({
      roughness: 0.95,
      sheen: 0.6,
      sheenRoughness: 0.6,
      side: 2,
      vertexColors: true,
    }),
    tone,
    {
      colour: `
  float fine_ = seen_(vUv.xx);
  float high_ = 0.5 + 0.5 * cos(vUv.x * 6.2832);
  diffuseColor.rgb *= mix(0.85, 0.55 + 0.6 * high_, fine_) * (0.92 + 0.16 * soft_(vRest * 500.0));`,
      key: "knit",
      laid: true,
      surface: "normal = bent_(normal, high_ * 0.0016 * fine_, 1.0);",
    },
  );
  const plain = matter(
    new MeshPhysicalMaterial({
      roughness: 0.9,
      sheen: 0.6,
      sheenRoughness: 0.6,
      side: 2,
      vertexColors: true,
    }),
    tone,
    {
      colour:
        "float high_ = cloud_(vRest * 210.0);\n  diffuseColor.rgb *= 0.86 + 0.26 * high_;",
      key: "plain-cloth",
      surface: "normal = bent_(normal, high_ * 0.0012, 1.0);",
    },
  );
  const metal = matter(
    new MeshStandardMaterial({
      emissive: "#5a3206",
      envMapIntensity: 1.6,
      metalness: 1,
      roughness: 0.24,
      vertexColors: true,
    }),
    tone,
    { key: "metal" },
  );
  const shine = matter(
    new MeshPhysicalMaterial({
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      roughness: 0.35,
      vertexColors: true,
    }),
    tone,
    { key: "shine" },
  );
  const leather = matter(
    new MeshPhysicalMaterial({
      clearcoat: 0.25,
      clearcoatRoughness: 0.4,
      roughness: 0.55,
      side: 2,
      vertexColors: true,
    }),
    tone,
    {
      colour:
        "float high_ = cloud_(vRest * 170.0);\n  diffuseColor.rgb *= 0.8 + 0.36 * cloud_(vRest * 24.0) + 0.06 * high_;",
      key: "leather",
      surface:
        "normal = bent_(normal, high_ * 0.0009, 1.0);\n  roughnessFactor = clamp(roughnessFactor + (high_ - 0.5) * 0.3, 0.2, 1.0);",
    },
  );
  return {
    cloth: plain,
    cuffs: knit,
    jacketKnit: knit,
    jacketMetal: metal,
    knit,
    metal,
    shine,
    shoes: leather,
  };
}
