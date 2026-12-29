import { Color, MeshPhysicalMaterial, MeshStandardMaterial } from "three";

import { matter, type Tone } from "./matter.ts";
import { type Weave, type WeaveName, weaves } from "./weaves.ts";

// What the townsfolk wear: a weave (`weaves.ts`) and a colour for the top, the bottom and the jacket, and the things sewn on.

export interface Clothes {
  readonly bottom: readonly [WeaveName, string];
  readonly jacket?: readonly [WeaveName, string];
  readonly top: readonly [WeaveName, string];
}

const cloth = (
  tone: Tone,
  name: WeaveName,
  colour: string,
): MeshStandardMaterial => {
  const weave: Weave = weaves[name];
  return matter(
    new MeshPhysicalMaterial({
      color: colour,
      roughness: 0.92,
      sheen: weave.sheen ?? 0.5,
      sheenColor: colour,
      sheenRoughness: 0.55,
      side: 2,
      vertexColors: true,
    }),
    tone,
    {
      colour: weave.colour,
      ...(weave.head === undefined ? {} : { head: weave.head }),
      key: `cloth-${name}`,
      laid: true,
      surface: weave.surface,
      uniforms: { trim: { value: new Color("#e2ad47") } },
    },
  );
};

export const clothsOf = (
  tone: Tone,
  clothes: Clothes,
): Readonly<Record<"bottom" | "jacket" | "top", MeshStandardMaterial>> => ({
  bottom: cloth(tone, ...clothes.bottom),
  jacket: cloth(tone, ...(clothes.jacket ?? (["melton", "#2b2f38"] as const))),
  top: cloth(tone, ...clothes.top),
});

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
