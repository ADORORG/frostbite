import {
  Color,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  type Texture,
} from "three";

import { matter } from "../people/matter.ts";
import {
  type PatternName,
  patterns,
  type StuffName,
  stuffOf,
} from "./stuffs.ts";

// Clothes in a wrestler's own colours: a stuff, and a pattern drawn into it, worked out from where each point is on the body.

export interface Dye {
  readonly accent: string;
  readonly main: string;
  readonly second: string;
}

export interface Garb {
  readonly dye: Dye;
  // Their emblem, printed on the chest (or the back), if anything is; and how large (metres).
  readonly emblem?: Texture | null;
  readonly glow?: string;
  readonly pattern?: PatternName;
  readonly stuff: StuffName;
  // Where the middle of the chest is, as they rest (metres up).
  readonly chest: number;
}

const vertexHead =
  "attribute vec4 marks; attribute vec3 seam;\nvarying vec4 vMarks; varying vec3 vSeam;";
const head = `
varying vec4 vMarks; varying vec3 vSeam;
uniform vec3 dyeA; uniform vec3 dyeB; uniform vec3 dyeC; uniform vec3 glowing; uniform float chestAt;
#ifdef EMBLEM
uniform sampler2D emblem;
#endif
// A line this wide (metres, half of it), as fine as the picture can hold and no finer.
float mark_(float d, float half_) { float w = length(fwidth(vRest)) * 0.6 + 1e-5; return 1.0 - smoothstep(half_ - w * 0.5, half_ + w, abs(d)); }`;

const linear = (hex: string): Color => new Color(hex);
const uniformsOf = (garb: Garb) => ({
  chestAt: { value: garb.chest },
  dyeA: { value: linear(garb.dye.main) },
  dyeB: { value: linear(garb.dye.second) },
  dyeC: { value: linear(garb.dye.accent) },
  emblem: { value: garb.emblem ?? null },
  glowing: { value: linear(garb.glow ?? garb.dye.accent) },
});

function made(
  garb: Garb,
  key: string,
  before: string,
  after: string,
): MeshStandardMaterial {
  const stuff = stuffOf(garb.stuff);
  const material = matter(
    new MeshPhysicalMaterial({
      clearcoat: stuff.coat ?? 0,
      clearcoatRoughness: 0.45,
      roughness: stuff.rough,
      sheen: (stuff.sheen ?? 0.4) * 0.6,
      sheenColor: linear(garb.dye.main).multiplyScalar(0.5),
      sheenRoughness: 0.55,
      side: 2,
    }),
    {},
    {
      colour: `
  float lit_ = 0.0, hard_ = 0.0, rise_ = 0.0, crease_ = 0.0;
  vec3 dye_ = dyeA;
  ${before}
  diffuseColor.rgb = dye_;
  ${stuff.colour.replace(/vColor/g, "vMarks")}
  ${after}`,
      glow: "totalEmissiveRadiance += glowing * lit_ * 2.6;",
      head: `${head}${stuff.head ?? ""}`,
      key,
      laid: true,
      move: "vMarks = marks; vSeam = seam;",
      surface: `${stuff.surface}
  float near_ = clamp(0.004 / length(fwidth(vRest)), 0.0, 1.0);
  normal = bent_(normal, rise_ * 0.0011 * near_ + crease_ * 0.007 * (1.0 - hard_) * step(-0.9, vSeam.z), 1.0);
  roughnessFactor = mix(roughnessFactor, 0.28 + 0.2 * roughnessFactor, hard_);
  metalnessFactor = hard_;`,
      uniforms: { ...uniformsOf(garb), trim: { value: linear("#e2ad47") } },
      vertexHead,
    },
  );
  if (garb.emblem != null)
    material.defines = { ...material.defines, EMBLEM: "" };
  return material;
}

const printed = `
#ifdef EMBLEM
  vec2 print_ = vec2(vRest.x, chestAt - vRest.y) / 0.13 + 0.5;
  if (part_ < 0.5 && vRest.z > 0.02 && print_.x > 0.0 && print_.x < 1.0 && print_.y > 0.0 && print_.y < 1.0) {
    vec4 ink_ = texture2D(emblem, vec2(print_.x, 1.0 - print_.y));
    dye_ = mix(dye_, ink_.rgb * 0.62, ink_.a * 0.94);
  }
#endif`;

// Cloth cut to the body: a top, trousers, a jacket.
export function garbOf(garb: Garb): MeshStandardMaterial {
  const pattern = garb.pattern ?? "plain";
  return made(
    garb,
    `garb-${garb.stuff}-${pattern}${garb.emblem == null ? "" : "-printed"}`,
    `float side_of_ = vRest.x > 0.0 ? 0.0 : 1.0, down_ = vMarks.z;
  float part_ = vSeam.z > 5.0 ? 3.0 + side_of_ : vSeam.z > 0.0 ? 1.0 + side_of_ : 0.0;
  // (Metres from the outside seam; on the inside, far from it.)
  float seam_ = vSeam.y > 0.0 ? vSeam.x : 0.25 - abs(vSeam.x);
  vec2 from_ = vec2(vRest.x, vRest.y - chestAt - 0.085);
  ${patterns[pattern]}
  // Creases: across the inside of an elbow and a knee, and where a top gathers above the hips.
  crease_ = cloud_(part_ < 0.5 ? vRest * vec3(8.0, 26.0, 8.0) : vec3(down_ * 21.0, seam_ * 8.0 + side_of_ * 5.0, 0.0)) * (part_ < 0.5 ? smoothstep(-0.02, -0.26, from_.y) : exp(-pow((down_ - 0.5) / 0.17, 2.0)) + 0.35 * smoothstep(0.78, 0.95, down_));
  ${printed}`,
    "diffuseColor.rgb *= 0.3 + 0.7 * vMarks.x;",
  );
}

// What is sewn on (a hood, ribs, a collar, shoes): three colours by which part of it a point is.
export const trimOf = (garb: Garb): MeshStandardMaterial =>
  made(
    garb,
    `trim-${garb.stuff}`,
    "dye_ = dyeA * vMarks.x + dyeB * vMarks.y + dyeC * vMarks.z;",
    "diffuseColor.rgb *= 0.35 + 0.65 * vMarks.w;",
  );
