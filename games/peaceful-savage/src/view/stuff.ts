import {
  type ColorRepresentation,
  MeshPhysicalMaterial,
  type MeshPhysicalMaterialParameters,
  type MeshStandardMaterial,
  type Side,
  type Texture,
} from "three";

import { type Extra, matter } from "./matter.ts";
import type { Tone } from "./palette.ts";

// The world's materials by name: what a thing is made of, not how it is coloured. Each is worked out in space, so a wall and the ceiling it
// runs into are one skin of plaster, and boards run on from room to room.
export type Stuff =
  | "bark"
  | "boards"
  | "brass"
  | "bronze"
  | "carpet"
  | "cork"
  | "flags"
  | "lacquer"
  | "leaf"
  | "leather"
  | "linen"
  | "metal"
  | "petal"
  | "plain"
  | "plaster"
  | "scales"
  | "snake"
  | "soil"
  | "stone"
  | "terrazzo"
  | "turf"
  | "wood";

type Making = Omit<Extra, "key"> & {
  readonly physical?: MeshPhysicalMaterialParameters;
};

const bump = (much: number): string =>
  `normal = bent_(normal, high_ * ${much.toFixed(5)}, 1.0);`;

// The nearest of a scatter of points: how far (x), how far the next is (y), and a chance of its own (z).
const cells = `
vec3 cells_(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec3 best = vec3(9.0, 9.0, 0.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 n = vec2(x, y); float a = hash_(vec3(i + n, 1.7)), b = hash_(vec3(i + n, 8.3));
    float d = length(n + vec2(a, b) - f);
    if (d < best.x) best = vec3(d, best.x, a); else if (d < best.y) best.y = d;
  }
  return best;
}`;

const makings: Readonly<Record<Stuff, Making>> = {
  // The bark of a very old tree: long ridges that split and join, dark between.
  bark: {
    colour: `
  vec3 b_ = vec3(vWhere_.x * 7.0, vWhere_.y * 1.5, vWhere_.z * 7.0) + 0.9 * cloud_(vWhere_ * 1.6);
  float high_ = smoothstep(0.12, 0.62, abs(soft_(b_) - 0.5) * 2.0) * 0.7 + 0.3 * cloud_(vWhere_ * vec3(34.0, 9.0, 34.0));
  diffuseColor.rgb *= (0.34 + 0.95 * high_) * (0.85 + 0.3 * cloud_(vWhere_ * 0.9));`,
    physical: { roughness: 0.92 },
    surface: bump(0.03),
  },
  // Oiled boards a hand and a half wide, each cut from its own part of the tree.
  boards: {
    colour: `
  vec2 at_ = vWhere_.zx; float row = floor(at_.y / 0.16); float run = at_.x + hash_(vec3(row, 3.0, 1.0)) * 5.0; float board = floor(run / 1.9);
  float own = hash_(vec3(row, board, 7.0));
  vec3 g_ = vec3(at_.x * 0.8 + own * 40.0, at_.y * 9.0, own * 9.0);
  float ring_ = sin((cloud_(g_) * 2.6 + at_.y * 7.0 + own * 6.0) * 6.2832);
  float fine_ = soft_(vec3(at_.x * 14.0, at_.y * 420.0, own));
  vec2 e_ = vec2(fract(run / 1.9) * 1.9, fract(at_.y / 0.16) * 0.16); vec2 edge_ = min(e_, vec2(1.9, 0.16) - e_);
  float gap_ = smoothstep(0.0008, 0.0034, min(edge_.x, edge_.y) + 0.0);
  float high_ = gap_ + 0.05 * fine_ + 0.03 * ring_;
  diffuseColor.rgb *= (0.72 + 0.4 * own) * (0.9 + 0.1 * ring_) * (0.86 + 0.24 * fine_) * mix(0.35, 1.0, gap_);`,
    physical: { clearcoat: 0.35, clearcoatRoughness: 0.28, roughness: 0.5 },
    surface: bump(0.0016),
  },
  brass: {
    colour:
      "float high_ = soft_(vRest * vec3(40.0, 700.0, 700.0));\n  diffuseColor.rgb *= 0.92 + 0.14 * cloud_(vWhere_ * 5.0);",
    physical: { envMapIntensity: 1.5, metalness: 1, roughness: 0.24 },
    surface: "roughnessFactor += (high_ - 0.5) * 0.12;",
  },
  // Brushed bronze, worn bright where hands go.
  bronze: {
    colour:
      "float high_ = soft_(vWhere_ * vec3(12.0, 520.0, 520.0));\n  diffuseColor.rgb *= 0.78 + 0.4 * cloud_(vWhere_ * 3.0);",
    physical: { envMapIntensity: 1.4, metalness: 1, roughness: 0.34 },
    surface: "roughnessFactor += (high_ - 0.5) * 0.22;",
  },
  carpet: {
    colour: `
  float high_ = soft_(vWhere_ * vec3(330.0, 60.0, 330.0)) * 0.7 + cloud_(vWhere_ * 9.0) * 0.3;
  diffuseColor.rgb *= 0.6 + 0.62 * high_;`,
    physical: { roughness: 1, sheen: 1, sheenRoughness: 0.6 },
    surface: bump(0.004),
  },
  cork: {
    colour: `
  vec3 c_ = cells_(vWhere_.xz * 95.0); float high_ = c_.x;
  diffuseColor.rgb *= 0.78 + 0.34 * c_.z + 0.1 * cloud_(vWhere_ * 2.0);`,
    head: cells,
    physical: { roughness: 0.85 },
    surface: bump(0.0008),
  },
  // Great flags of honed stone, no two alike, with fine open joints and a crack here and there.
  flags: {
    colour: `
  vec2 at_ = vWhere_.xz * 0.82 + 0.16 * vec2(cloud_(vWhere_ * 0.8), cloud_(vWhere_ * 0.8 + 9.0));
  vec3 c_ = cells_(at_); float joint_ = smoothstep(0.012, 0.05, c_.y - c_.x);
  float vein_ = smoothstep(0.035, 0.0, abs(cloud_(vWhere_ * 1.7 + c_.z * 20.0) - 0.5)) * step(0.45, c_.z);
  float grain_ = cloud_(vWhere_ * 46.0);
  float high_ = joint_ - 0.25 * vein_ + 0.1 * grain_;
  diffuseColor.rgb *= (0.74 + 0.36 * c_.z) * (0.84 + 0.32 * grain_) * mix(0.32, 1.0, joint_) * (1.0 - 0.35 * vein_);`,
    head: cells,
    physical: { clearcoat: 0.3, clearcoatRoughness: 0.35, roughness: 0.55 },
    surface: bump(0.007),
  },
  // Piano lacquer.
  lacquer: {
    physical: { clearcoat: 1, clearcoatRoughness: 0.07, roughness: 0.4 },
  },
  leaf: {
    glow: "totalEmissiveRadiance += diffuseColor.rgb * 0.05;",
    physical: { roughness: 0.62, side: 2 },
  },
  leather: {
    colour: `
  float high_ = 1.0 - cells_(vRest.xy * 130.0 + vRest.z * 130.0).x;
  diffuseColor.rgb *= 0.82 + 0.26 * cloud_(vRest * 7.0) + 0.06 * high_;`,
    head: cells,
    physical: { clearcoat: 0.2, clearcoatRoughness: 0.4, roughness: 0.52 },
    surface: bump(0.0012),
  },
  linen: {
    colour: `
  vec3 w_ = vRest * 260.0; float fine_ = seen_(w_.xy * 0.6);
  float high_ = 0.5 + 0.25 * sin(w_.x * 1.9) * sin(w_.y * 1.9 + w_.z) + 0.25 * sin(w_.z * 1.9 + w_.y);
  diffuseColor.rgb *= mix(0.95, 0.84 + 0.24 * high_, fine_) * (0.86 + 0.26 * cloud_(vRest * 5.0));`,
    physical: { roughness: 0.95, sheen: 0.7, sheenRoughness: 0.5 },
    surface:
      "normal = bent_(normal, (high_ * 0.0006 * fine_) + cloud_(vRest * 6.0) * 0.012, 1.0);",
  },
  metal: {
    colour: "float high_ = soft_(vRest * vec3(30.0, 600.0, 600.0));",
    physical: { envMapIntensity: 1.3, metalness: 0.95, roughness: 0.3 },
    surface: "roughnessFactor += (high_ - 0.5) * 0.16;",
  },
  petal: {
    glow: "totalEmissiveRadiance += diffuseColor.rgb * 0.16;",
    physical: { roughness: 0.6, side: 2 },
  },
  // Whatever has no better name: a fine satin composite, as good modern furniture has.
  plain: {
    colour:
      "float high_ = cloud_(vRest * 60.0);\n  diffuseColor.rgb *= 0.9 + 0.2 * cloud_(vRest * 4.0);",
    physical: { clearcoat: 0.25, clearcoatRoughness: 0.4, roughness: 0.55 },
    surface: bump(0.0006),
  },
  // Hand-trowelled plaster: broad soft passes of the trowel, polished in places.
  plaster: {
    colour: `
  float pass_ = cloud_(vWhere_ * vec3(1.6, 2.3, 1.6)); float high_ = pass_ * 0.7 + 0.3 * cloud_(vWhere_ * 21.0);
  diffuseColor.rgb *= 0.86 + 0.24 * pass_ + 0.05 * cloud_(vWhere_ * 40.0);`,
    physical: { roughness: 0.78 },
    surface: `${bump(0.006)}\n  roughnessFactor -= 0.22 * smoothstep(0.5, 0.7, pass_);`,
  },
  // The roof's tiles: rows of long scales lapping like a dragon's, each its own shade of fired bronze and plum.
  scales: {
    colour: `
  vec2 t_ = vUv; float row = floor(t_.y); t_.x += 0.5 * mod(row, 2.0); float col = floor(t_.x); vec2 q_ = fract(t_);
  float own = hash_(vec3(col, row, 2.0));
  float tongue = length(vec2((q_.x - 0.5) * 1.9, max(0.0, 0.42 - q_.y) * 1.9)); float gap_ = smoothstep(0.99, 0.9, tongue);
  float high_ = gap_ * (0.35 + 0.65 * (1.0 - q_.y)) + 0.05 * cloud_(vWhere_ * 30.0);
  vec3 plum_ = mix(vec3(0.062, 0.017, 0.043), vec3(0.105, 0.034, 0.018), own); plum_ = mix(plum_, vec3(0.034, 0.02, 0.085), smoothstep(0.6, 1.0, hash_(vec3(col, row, 5.0))));
  diffuseColor.rgb = plum_ * (0.62 + 0.7 * (1.0 - q_.y)) * mix(0.2, 1.0, gap_);`,
    laid: true,
    physical: {
      clearcoat: 0.3,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.6,
      roughness: 0.55,
    },
    surface: bump(0.045),
  },
  // The great snake's skin: rows of keeled diamonds, wet with light.
  snake: {
    colour: `
  vec2 t_ = vec2(vUv.x * 9.0, vUv.y * 5.0); vec2 r_ = vec2(t_.x + t_.y, t_.x - t_.y); vec2 q_ = abs(fract(r_) - 0.5); float edge_ = 0.5 - max(q_.x, q_.y);
  float fine_ = seen_(r_); float gap_ = mix(1.0, smoothstep(0.02, 0.13, edge_), fine_);
  float high_ = gap_ * (0.6 + edge_);
  diffuseColor.rgb *= (0.8 + 0.3 * hash_(vec3(floor(r_), 1.0))) * mix(0.3, 1.0, gap_);`,
    laid: true,
    physical: { clearcoat: 0.8, clearcoatRoughness: 0.2, roughness: 0.45 },
    surface: bump(0.03),
  },
  soil: {
    colour: `
  float high_ = cloud_(vWhere_ * 16.0) * 0.6 + cloud_(vWhere_ * 70.0) * 0.4;
  diffuseColor.rgb *= 0.55 + 0.8 * high_;`,
    physical: { roughness: 1 },
    surface: bump(0.03),
  },
  stone: {
    colour: `
  float grain_ = cloud_(vWhere_ * 60.0); float high_ = cloud_(vWhere_ * 5.0) * 0.5 + grain_ * 0.5;
  diffuseColor.rgb *= (0.8 + 0.3 * cloud_(vWhere_ * 1.8)) * (0.82 + 0.34 * grain_);`,
    physical: { clearcoat: 0.12, clearcoatRoughness: 0.5, roughness: 0.68 },
    surface: bump(0.006),
  },
  // Chips of marble and brass set in the colour of the floor and polished flat.
  terrazzo: {
    colour: `
  vec3 c_ = cells_(vWhere_.xz * 17.0 + 0.25 * vec2(cloud_(vWhere_ * 9.0), cloud_(vWhere_ * 9.0 + 4.0)));
  vec3 d_ = cells_(vWhere_.xz * 46.0); float chip_ = smoothstep(0.36, 0.33, c_.x) * step(0.38, c_.z); float bit_ = smoothstep(0.34, 0.3, d_.x) * step(0.5, d_.z);
  vec3 tint_ = c_.z > 0.9 ? vec3(0.72, 0.46, 0.14) : c_.z > 0.7 ? vec3(0.42, 0.37, 0.31) : c_.z > 0.52 ? vec3(0.09, 0.07, 0.1) : vec3(0.46, 0.3, 0.24);
  diffuseColor.rgb *= 0.9 + 0.2 * cloud_(vWhere_ * 3.0);
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(0.5, 0.46, 0.42), bit_ * 0.4), tint_, chip_);
  vec2 slab_ = abs(fract(vWhere_.xz / 1.5) - 0.5) * 1.5; float seam_ = smoothstep(0.0025, 0.005, 0.75 - max(slab_.x, slab_.y));
  diffuseColor.rgb = mix(vec3(0.45, 0.29, 0.09), diffuseColor.rgb, seam_);`,
    head: cells,
    physical: { clearcoat: 0.8, clearcoatRoughness: 0.1, roughness: 0.42 },
  },
  // The ground of the meadow under its grass: turf, thinner and browner in places, clover in others.
  turf: {
    colour: `
  float patch_ = cloud_(vWhere_ * vec3(0.33, 0.0, 0.33)); float blades_ = soft_(vWhere_ * vec3(120.0, 20.0, 120.0)) * 0.6 + soft_(vWhere_ * vec3(37.0, 20.0, 37.0)) * 0.4;
  float high_ = blades_ * 0.6 + cloud_(vWhere_ * 3.0) * 0.4;
  vec3 deep_ = diffuseColor.rgb * vec3(0.42, 0.55, 0.5), light_ = diffuseColor.rgb * vec3(1.12, 1.08, 0.75);
  diffuseColor.rgb = mix(deep_, light_, smoothstep(0.2, 0.85, blades_ * 0.65 + patch_ * 0.45)) * (0.7 + 0.45 * cloud_(vWhere_ * vec3(1.4, 0.0, 1.4)));`,
    physical: { roughness: 0.95 },
    surface: bump(0.03),
  },
  // Dark figured wood, its rings running the length of the piece, oiled.
  wood: {
    colour: `
  vec3 g_ = vRest * vec3(1.6, 7.0, 7.0); float warp_ = cloud_(g_ * 0.6);
  float ring_ = 0.5 + 0.5 * sin((length(vRest.yz * vec2(1.0, 1.7) + 0.35) * 9.0 + warp_ * 2.2) * 6.2832);
  float fine_ = soft_(vRest * vec3(16.0, 380.0, 380.0)); float high_ = ring_ * 0.4 + fine_ * 0.6;
  diffuseColor.rgb *= (0.66 + 0.4 * ring_) * (0.82 + 0.32 * fine_);`,
    physical: { clearcoat: 0.45, clearcoatRoughness: 0.22, roughness: 0.48 },
    surface: bump(0.0007),
  },
};

export interface PaintParameters {
  readonly clear?: number;
  readonly color?: ColorRepresentation;
  readonly emissive?: ColorRepresentation;
  readonly emissiveIntensity?: number;
  readonly emissiveMap?: Texture | null;
  readonly map?: Texture | null;
  readonly opacity?: number;
  readonly roughness?: number;
  readonly side?: Side;
  readonly stuff?: Stuff;
  readonly transparent?: boolean;
  readonly vertexColors?: boolean;
}

// A material for a room, of a named stuff, in a colour, greying with its room. `extra` is laid over the stuff's own (the wind in a leaf).
export function painted(
  tone: Tone,
  parameters: PaintParameters,
  extra: Partial<Extra> = {},
): MeshStandardMaterial {
  const { clear, stuff = "plain", ...own } = parameters;
  const { physical = {}, ...making } = makings[stuff];
  const both = (name: "colour" | "glow" | "head" | "surface"): string =>
    `${making[name] ?? ""}\n${extra[name] ?? ""}`;
  return matter(
    new MeshPhysicalMaterial({
      ...physical,
      ...(clear === undefined ? {} : { clearcoat: clear }),
      ...own,
    }),
    tone,
    {
      ...making,
      ...extra,
      colour: both("colour"),
      glow: both("glow"),
      head: both("head"),
      key: `${stuff}-${extra.key ?? ""}`,
      surface: both("surface"),
    },
  );
}
