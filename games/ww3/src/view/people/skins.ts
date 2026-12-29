import { MeshPhysicalMaterial, MeshStandardMaterial } from "three";

import { matter, type Tone } from "./matter.ts";
import { type PackedPerson, pictureOf } from "./pack.ts";

// Skin, and what is set in it. Skin is deep and warm: light goes a little way in and comes out redder, it shines softly where it turns
// away, and its shadows are brown, never grey.

export const underSkin = `
  {
    float lean_ = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.42, 0.26) * (0.045 + 0.2 * pow(lean_, 2.4));
  }`;

export const sheenOfSkin = {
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

// (Without a person, only what every mouth and eye has: no pictures.)
export function skinsOf(person: PackedPerson | null, tone: Tone): Skins {
  const look = person === null ? null : pictureOf(person.pictures.look, false);
  const face = matter(
    new MeshPhysicalMaterial({
      ...sheenOfSkin,
      bumpMap: look,
      bumpScale: 0.5,
      map: person === null ? null : pictureOf(person.pictures.skin, true),
      roughness: 1,
      roughnessMap: look,
    }),
    tone,
    {
      glow: underSkin,
      key: "face",
    },
  );
  const bare = matter(
    new MeshPhysicalMaterial({
      ...sheenOfSkin,
      roughness: 0.52,
      vertexColors: true,
    }),
    tone,
    {
      colour: "diffuseColor.rgb *= 0.93 + 0.14 * cloud_(vRest * 60.0);",
      glow: underSkin,
      key: "bare",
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
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.35,
      roughness: 0.4,
      vertexColors: true,
    }),
    tone,
    {
      // Teeth and tongue lie in the shade of the lips. The teeth are one strip as modelled: here each is parted from the next by a fine
      // shadow, the middle ones wider, and they run up into the gum.
      colour: `
  {
    float tooth_ = step(diffuseColor.r - diffuseColor.b, 0.32);
    float x_ = abs(vRest.x) * 1000.0;
    float at_ = x_ < 8.0 ? x_ / 8.0 : 1.0 + (x_ - 8.0) / 6.4;
    float gap_ = 1.0 - smoothstep(0.0, 0.11, min(fract(at_), 1.0 - fract(at_)));
    vec3 enamel = mix(vec3(0.72, 0.68, 0.62), vec3(0.64, 0.59, 0.51), smoothstep(8.0, 26.0, x_)) * (1.0 - 0.4 * gap_);
    float light_ = 0.6 + 0.4 * smoothstep(0.0, 0.8, normalize(vNormal).z);
    diffuseColor.rgb = mix(diffuseColor.rgb * light_ * 0.8, enamel * light_ * smoothstep(34.0, 14.0, x_), tooth_);
  }`,
      // They keep a little light of their own, so a smile is never grey.
      glow: "totalEmissiveRadiance += diffuseColor.rgb * vec3(0.12, 0.11, 0.09);",
      key: "mouth",
    },
  );
  return { arms: bare, bare, face, lash, mouth };
}
