import { MeshPhysicalMaterial, type MeshStandardMaterial } from "three";

import type { Species } from "../../roster/looks.ts";
import { matter } from "../people/matter.ts";

// What covers everybody who is not a person: the skin under fur and feathers, scales, wet hide, jelly, steel, and stone. The colour is each
// corner's own (a muzzle is paler than a brow); what it is made of is worked out here from where a point is.
export type Hide = "fur" | "jelly" | "scales" | "steel" | "stone" | "wet";

export const hideOf: Readonly<Record<Species, Hide>> = {
  alien: "wet",
  ape: "fur",
  bird: "fur",
  blob: "jelly",
  block: "stone",
  cat: "fur",
  dog: "fur",
  dragon: "scales",
  fox: "fur",
  frog: "wet",
  hippo: "wet",
  human: "wet",
  kraken: "wet",
  penguin: "fur",
  pixel: "stone",
  robot: "steel",
  squirrel: "fur",
  whale: "wet",
};

interface Cover {
  readonly coat?: number;
  readonly colour: string;
  readonly glow?: string;
  readonly metal?: number;
  readonly rough: number;
  readonly surface: string;
}

const covers: Readonly<Record<Hide, Cover>> = {
  // Short nap, lying down, darker in the parting.
  fur: {
    colour: `
  float high_ = cloud_(vRest * vec3(420.0, 90.0, 420.0));
  diffuseColor.rgb *= 0.5 + 0.7 * high_;`,
    rough: 0.92,
    surface: "normal = bent_(normal, high_ * 0.0016, 1.0);",
  },
  jelly: {
    coat: 1,
    colour: `
  float high_ = cloud_(vRest * 9.0 + vec3(0.0, uClock * 0.12, 0.0));
  float lean_ = 1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0);
  diffuseColor.rgb *= 0.55 + 0.5 * high_;
  // Bubbles hang in it.
  float bead_ = smoothstep(0.66, 0.74, soft_(vRest * 46.0 - vec3(0.0, uClock * 0.2, 0.0)));`,
    glow: "totalEmissiveRadiance += diffuseColor.rgb * (0.12 + 0.55 * pow(lean_, 2.0) + 0.3 * bead_);",
    rough: 0.12,
    surface: "normal = bent_(normal, high_ * 0.004, 1.0);",
  },
  // Overlapping scales, larger down the throat, with a keel to each.
  scales: {
    coat: 0.35,
    colour: `
  vec2 on_ = vec2(atan(vRest.x, vRest.z + 0.02) * 0.1, vRest.y) * 95.0;
  on_.x += 0.5 * step(1.0, mod(floor(on_.y), 2.0));
  vec2 in_ = fract(on_) - 0.5;
  float away_ = length(vec2(in_.x, in_.y - 0.35) * vec2(1.0, 0.72));
  float high_ = smoothstep(0.62, 0.2, away_) + 0.3 * smoothstep(0.08, 0.0, abs(in_.x));
  diffuseColor.rgb *= (0.45 + 0.6 * high_) * (0.8 + 0.4 * soft_(vRest * 34.0));`,
    rough: 0.42,
    surface:
      "normal = bent_(normal, high_ * 0.0026 * clamp(0.0022 / length(fwidth(vRest)), 0.0, 1.0), 1.0);",
  },
  // Panels bolted together, scuffed at the edges.
  steel: {
    colour: `
  vec3 cell_ = abs(fract(vRest * vec3(13.0, 10.0, 13.0)) - 0.5);
  float gap_ = smoothstep(0.468, 0.488, max(cell_.x, max(cell_.y, cell_.z)));
  float worn_ = cloud_(vRest * 40.0);
  diffuseColor.rgb = diffuseColor.rgb * (0.7 + 0.35 * worn_) * (1.0 - 0.8 * gap_);
  float high_ = (1.0 - gap_) + 0.12 * cloud_(vRest * vec3(300.0, 20.0, 300.0));`,
    metal: 0.92,
    rough: 0.34,
    surface:
      "normal = bent_(normal, high_ * 0.0014, 1.0);\n  roughnessFactor = clamp(roughnessFactor + (worn_ - 0.5) * 0.35 + gap_ * 0.4, 0.12, 1.0);",
  },
  stone: {
    colour: `
  float high_ = cloud_(vRest * 70.0) + 0.5 * cloud_(vRest * 260.0);
  diffuseColor.rgb *= 0.55 + 0.45 * high_;`,
    rough: 0.85,
    surface: "normal = bent_(normal, high_ * 0.0024, 1.0);",
  },
  // Slick, mottled, creased.
  wet: {
    coat: 0.8,
    colour: `
  float spot_ = smoothstep(0.5, 0.62, cloud_(vRest * 17.0));
  float high_ = cloud_(vRest * 150.0) + 0.6 * cloud_(vRest * vec3(30.0, 70.0, 30.0));
  diffuseColor.rgb *= (0.72 + 0.26 * high_) * (1.0 - 0.32 * spot_);`,
    rough: 0.4,
    surface: "normal = bent_(normal, high_ * 0.0016, 1.0);",
  },
};

const made = new Map<Hide, MeshStandardMaterial>();
export function hideStuff(hide: Hide): MeshStandardMaterial {
  const known = made.get(hide);
  if (known !== undefined) return known;
  const { coat = 0, colour, glow, metal = 0, rough, surface } = covers[hide];
  const stuff = matter(
    new MeshPhysicalMaterial({
      clearcoat: coat,
      clearcoatRoughness: 0.25,
      metalness: metal,
      roughness: rough,
      vertexColors: true,
    }),
    {},
    {
      colour,
      ...(glow === undefined ? {} : { glow }),
      key: `hide-${hide}`,
      surface,
    },
  );
  made.set(hide, stuff);
  return stuff;
}
