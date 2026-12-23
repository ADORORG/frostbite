import { MeshPhysicalMaterial, MeshStandardMaterial } from "three";

import { matter } from "../matter.ts";
import type { Tone } from "../palette.ts";
import { type PackedPerson, pictureOf } from "./people.ts";

// Skin, and what is set in it. Skin is deep and warm: light goes a little way in and comes out redder, it shines softly where it turns
// away, and its shadows are brown, never grey. Gold lies in it (Mama's markings on her brow, under her eyes and round her arms; the dust of
// stars on Zora's cheeks) and lights with their spark.
export interface Lit {
  // How brightly the gold shines (0 to 1).
  readonly gold: { value: number };
}

const under = `
  {
    float lean_ = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.42, 0.26) * (0.045 + 0.2 * pow(lean_, 2.4));
  }`;

const sheen = {
  sheen: 0.35,
  sheenColor: "#a0553a",
  sheenRoughness: 0.45,
  specularIntensity: 0.75,
};

export interface Skins {
  readonly arms: MeshStandardMaterial;
  readonly bare: MeshStandardMaterial;
  readonly face: MeshStandardMaterial;
  readonly lash: MeshStandardMaterial;
  readonly mouth: MeshStandardMaterial;
}

export function skinsOf(person: PackedPerson, tone: Tone, lit: Lit): Skins {
  const look = pictureOf(person.pictures.look, false);
  const uniforms = { goldLit: lit.gold };
  const face = matter(
    new MeshPhysicalMaterial({
      ...sheen,
      bumpMap: look,
      bumpScale: 0.5,
      map: pictureOf(person.pictures.skin, true),
      roughness: 1,
      roughnessMap: look,
    }),
    tone,
    {
      glow: `${under}
#ifdef USE_ROUGHNESSMAP
  {
    float gold_ = smoothstep(0.35, 0.75, texture2D(roughnessMap, vRoughnessMapUv).b);
    totalEmissiveRadiance += vec3(1.0, 0.62, 0.2) * gold_ * (0.35 + 1.9 * goldLit);
  }
#endif`,
      head: "uniform float goldLit;",
      key: "face",
      uniforms,
    },
  );
  const bare = matter(
    new MeshPhysicalMaterial({
      ...sheen,
      roughness: 0.52,
      vertexColors: true,
    }),
    tone,
    {
      colour: "diffuseColor.rgb *= 0.93 + 0.14 * cloud_(vRest * 60.0);",
      glow: under,
      key: "bare",
    },
  );
  const arms = matter(
    new MeshPhysicalMaterial({
      ...sheen,
      roughness: 0.52,
      vertexColors: true,
    }),
    tone,
    {
      colour: "diffuseColor.rgb *= 0.93 + 0.14 * cloud_(vRest * 60.0);",
      glow: `${under}
  {
    // Gold bands round the arm: chevrons between two lines, a row of dots, and a finer band above the wrist.
    float v_ = vUv.y;
    float zig = abs(fract(vUv.x * 9.0) - 0.5) * 2.0;
    float gold_ = max(line_(v_ - 0.2, 0.0035), line_(v_ - 0.335, 0.0035));
    gold_ = max(gold_, line_(v_ - 0.228 - zig * 0.05, 0.0055));
    gold_ = max(gold_, line_(v_ - 0.256 - zig * 0.05, 0.003));
    vec2 dot_ = vec2((fract(vUv.x * 15.0) - 0.5) / 15.0 * 0.62, v_ - 0.366);
    gold_ = max(gold_, 1.0 - smoothstep(0.0075, 0.0095, length(dot_)));
    float fine = abs(fract(vUv.x * 14.0) - 0.5) * 2.0;
    gold_ = max(gold_, max(line_(v_ - 0.7, 0.0028), line_(v_ - 0.725 - fine * 0.022, 0.003)));
    gold_ = max(gold_, line_(v_ - 0.77, 0.0028));
    float pulse = 0.75 + 0.25 * sin(savageClock * 1.7 - v_ * 9.0);
    totalEmissiveRadiance += vec3(1.0, 0.62, 0.2) * gold_ * (0.4 + 2.2 * goldLit) * pulse;
  }`,
      head: "uniform float goldLit;",
      key: "arms",
      laid: true,
      uniforms,
    },
  );
  const lash = matter(
    new MeshStandardMaterial({
      color: "#080404",
      roughness: 0.8,
      side: 2,
    }),
    tone,
    {
      // Single lashes, each tapering to its tip, thinner toward the corners of the eye.
      colour: `
  {
    // The lower lashes (marked so) are few and short.
    bool lower_ = vUv.x > 25.0;
    float x_ = lower_ ? vUv.x - 50.0 : vUv.x;
    float way = x_ * (lower_ ? 15.0 : 34.0) + (vUv.y * vUv.y) * 0.5 * sign(x_);
    float hair_ = abs(fract(way) - 0.5) * 2.0;
    if (lower_ ? (hair_ > 0.42 - 0.6 * vUv.y || vUv.y > 0.6) : (hair_ > 1.02 - 0.86 * vUv.y || vUv.y > 0.985)) discard;
  }`,
      key: "lash",
      laid: true,
    },
  );
  const mouth = matter(
    new MeshPhysicalMaterial({
      clearcoat: 0.8,
      clearcoatRoughness: 0.15,
      roughness: 0.3,
      vertexColors: true,
    }),
    tone,
    {
      // Teeth and tongue lie in the shade of the lips.
      colour:
        "diffuseColor.rgb *= 0.32 + 0.5 * smoothstep(0.0, 1.0, normalize(vNormal).z);",
      key: "mouth",
    },
  );
  return { arms, bare, face, lash, mouth };
}
