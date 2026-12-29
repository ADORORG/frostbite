import { type Weave, type WeaveName, weaves } from "../people/weaves.ts";

// What wrestlers' clothes are made of besides the townsfolk's weaves: stretch cloth, ripstop nylon, leather, satin and heavy cotton for a
// robe. Each works out `high_`, the height of its surface, darkens its colour by it and bends the light by it, fading to plain where a
// thread is smaller than a dot.

export interface Stuff extends Weave {
  readonly coat?: number;
  readonly rough: number;
}

const stretch: Stuff = {
  coat: 0.12,
  colour: `
  vec2 w_ = vUv * 90.0;
  float fine_ = seen_(w_);
  float high_ = 0.5 + 0.5 * sin(w_.x * 6.2832) * sin(w_.y * 6.2832);
  diffuseColor.rgb *= mix(0.95, 0.88 + 0.16 * high_, fine_);`,
  rough: 0.5,
  sheen: 0.35,
  surface: "normal = bent_(normal, high_ * 0.0001 * fine_, 1.0);",
};
const nylon: Stuff = {
  coat: 0.18,
  colour: `
  vec2 w_ = vUv * 18.0;
  float fine_ = seen_(w_);
  vec2 rip_ = abs(fract(w_) - 0.5);
  float high_ = smoothstep(0.42, 0.49, max(rip_.x, rip_.y)) * fine_ + 2.2 * cloud_(vRest * vec3(34.0, 22.0, 34.0));
  diffuseColor.rgb *= 0.8 + 0.16 * high_;`,
  rough: 0.46,
  sheen: 0.1,
  surface: "normal = bent_(normal, high_ * 0.0012, 1.0);",
};
const leather: Stuff = {
  coat: 0.3,
  colour: `
  float high_ = cloud_(vRest * 230.0) + 1.6 * cloud_(vRest * vec3(16.0, 11.0, 16.0));
  diffuseColor.rgb *= 0.62 + 0.3 * high_;`,
  rough: 0.5,
  sheen: 0,
  surface:
    "normal = bent_(normal, high_ * 0.0016, 1.0);\n  roughnessFactor = clamp(roughnessFactor + (high_ - 1.3) * 0.18, 0.2, 1.0);",
};
const satin: Stuff = {
  coat: 0.1,
  colour: `
  float high_ = cloud_(vRest * vec3(24.0, 7.0, 24.0));
  diffuseColor.rgb *= 0.9 + 0.2 * high_;`,
  rough: 0.34,
  sheen: 0.7,
  surface: "normal = bent_(normal, high_ * 0.0011, 1.0);",
};
const cotton: Stuff = {
  colour: `
  vec2 w_ = vUv * 26.0;
  float fine_ = seen_(w_);
  vec2 rice_ = fract(w_ + vec2(0.0, 0.5 * step(1.0, mod(w_.x, 2.0)))) - 0.5;
  float high_ = (1.0 - smoothstep(0.1, 0.45, length(rice_ * vec2(1.4, 0.9)))) * fine_;
  diffuseColor.rgb *= (0.88 + 0.16 * high_) * (0.92 + 0.14 * cloud_(vRest * 16.0));`,
  rough: 0.95,
  sheen: 0.4,
  surface: "normal = bent_(normal, high_ * 0.0008, 1.0);",
};

const kits: Readonly<Record<string, Stuff>> = {
  cotton,
  leather,
  nylon,
  satin,
  stretch,
};
export type StuffName =
  WeaveName | "cotton" | "leather" | "nylon" | "satin" | "stretch";

export function stuffOf(name: StuffName): Stuff {
  const known = kits[name];
  if (known !== undefined) return known;
  for (const [one, weave] of Object.entries(weaves))
    if (one === name) return { ...weave, rough: 0.92 };
  return stretch;
}

// What is drawn into the cloth: each sets `dye_` from the three colours, and may light a line (`lit_`), harden into metal (`hard_`) or stand
// out (`rise_`). `part_` is 0 on the body, 1 and 2 on the arms and 3 and 4 on the legs; `down_` how far down a limb; `seam_` metres from the
// seam down the outside; `from_` metres from the middle of the chest, in units of the body's own width where it matters.
export const patterns = {
  // One colour.
  plain: "",
  // Sleek panels: darker under the arms and inside the legs, lines of light down the outside, and a zip.
  future: `
  float side_ = smoothstep(0.034, 0.036, abs(seam_));
  dye_ = mix(dyeB, dyeA, side_ * step(0.5, part_) + (1.0 - step(0.5, part_)));
  float yoke_ = from_.y + 0.35 * abs(from_.x);
  dye_ = mix(dye_, dyeB, (1.0 - step(0.5, part_)) * smoothstep(-0.002, 0.0, yoke_ - 0.03));
  lit_ = mark_(seam_, 0.0036) + (1.0 - step(0.5, part_)) * mark_(yoke_ - 0.03, 0.0028);
  rise_ -= 1.2 * (mark_(abs(seam_) - 0.035, 0.0012) + (1.0 - step(0.5, part_)) * mark_(vRest.x, 0.003));`,
  // A living shell: ribs that follow the body, plates between them, and light running in the veins.
  biotech: `
  float curl_ = from_.y * 15.0 - abs(from_.x) * abs(from_.x) * 90.0 + 0.6 * cloud_(vRest * 9.0);
  if (part_ > 0.5) curl_ = down_ * 11.0 + abs(seam_) * 26.0;
  float rib_ = abs(fract(curl_) - 0.5) * 2.0;
  float plate_ = smoothstep(0.12, 0.42, rib_);
  dye_ = mix(dyeB * 0.45, dyeA, plate_) * (0.75 + 0.4 * cloud_(vRest * 60.0));
  hard_ = 0.55 * plate_;
  rise_ += 3.4 * smoothstep(0.0, 0.7, rib_) + 0.8 * cloud_(vRest * 90.0) * plate_;
  float vein_ = abs(cloud_(vRest * 13.0) - 0.5);
  lit_ = (1.0 - smoothstep(0.004, 0.02, vein_)) * (1.0 - plate_ * 0.75) * (0.65 + 0.35 * sin(uClock * 2.0 + vRest.y * 14.0));`,
  // Rows of small lacquered plates laced together, on the body; dark cloth with a guard on the forearm, on the arms.
  lamellar: `
  float body_ = 1.0 - step(0.5, part_);
  float guard_ = step(0.5, part_) * step(part_, 2.5) * smoothstep(0.5, 0.52, down_);
  vec2 cell_ = part_ < 0.5 ? vec2(vUv.x * 2.5, from_.y * 24.0) : vec2(vUv.x * 3.0, down_ * 16.0);
  cell_.x += 0.5 * step(1.0, mod(floor(cell_.y), 2.0));
  vec2 in_ = fract(cell_);
  float gap_ = max(smoothstep(0.44, 0.5, abs(in_.x - 0.5)), smoothstep(0.44, 0.5, abs(in_.y - 0.5)));
  float lace_ = (1.0 - smoothstep(0.05, 0.07, abs(abs(in_.x - 0.5) - 0.2))) * step(0.62, in_.y);
  float on_ = max(body_, guard_);
  dye_ = mix(dyeB * 0.35, mix(dyeA * (0.9 + 0.2 * in_.y), dyeC, lace_), on_);
  hard_ = on_ * 0.4 * (1.0 - lace_) * (1.0 - gap_);
  dye_ *= 1.0 - 0.75 * gap_ * on_;
  rise_ += on_ * (2.4 * (1.0 - gap_) + 1.6 * (1.0 - in_.y) + 0.8 * lace_);`,
  // Beaten steel, or bronze: plates over the chest and shoulders, straps, rivets; mail on the arms.
  steel: `
  float body_ = 1.0 - step(0.5, part_);
  float cap_ = step(0.5, part_) * step(part_, 2.5) * (1.0 - smoothstep(0.2, 0.21, down_));
  float on_ = max(body_, max(cap_, step(part_, 2.5) * smoothstep(0.55, 0.56, down_)));
  float band_ = part_ < 0.5 ? from_.y * 7.0 + abs(from_.x) * 1.4 : down_ * 7.0;
  float edge_ = abs(fract(band_) - 0.5);
  float ridge_ = smoothstep(0.4, 0.48, edge_);
  vec2 ring_ = fract(vUv * 11.0 + vec2(0.5 * step(1.0, mod(vUv.y * 11.0, 2.0)), 0.0)) - 0.5;
  float mail_ = 1.0 - smoothstep(0.06, 0.12, abs(length(ring_) - 0.33));
  dye_ = mix(vec3(0.2, 0.21, 0.23) * (0.35 + 0.8 * mail_), dyeA * 0.42 + vec3(0.13), on_);
  dye_ = mix(dye_, dyeC, on_ * ridge_ * 0.7);
  hard_ = mix(0.8, 0.95, on_);
  rise_ += mix(1.4 * mail_, 2.6 * (1.0 - ridge_) + 0.35 * cloud_(vRest * 55.0), on_);`,
  // The right arm is a machine: jointed plates, cables in the gaps, a ring of light at the elbow. The rest is a work vest.
  machine: `
  float arm_ = step(1.5, part_) * step(part_, 2.5);
  float seg_ = abs(fract(down_ * 6.5) - 0.5) * 2.0;
  float cut_ = max(1.0 - smoothstep(0.06, 0.12, seg_), mark_(abs(seam_) - 0.03, 0.0016));
  dye_ = mix(dye_, mix(vec3(0.62, 0.65, 0.7), vec3(0.03), cut_), arm_);
  hard_ = arm_ * (1.0 - cut_);
  lit_ = arm_ * mark_((down_ - 0.52) * 0.5, 0.005);
  rise_ += arm_ * (1.0 - cut_) * 3.0;
  float strap_ = (1.0 - arm_) * (mark_(abs(from_.x) - 0.075, 0.016) + mark_(from_.y + 0.12, 0.013) + mark_(from_.y + 0.2, 0.013));
  dye_ = mix(dye_, dyeB, clamp(strap_, 0.0, 1.0));
  rise_ += 1.6 * clamp(strap_, 0.0, 1.0);`,
  // A stripe down the outside, piped.
  stripe: `
  dye_ = mix(dye_, dyeC, (1.0 - smoothstep(0.012, 0.0135, abs(seam_))) * step(0.5, part_));
  dye_ = mix(dye_, vec3(0.92), (mark_(abs(seam_) - 0.0145, 0.0012)) * step(0.5, part_));`,
  // Trousers with a seam down each side, a fly, pockets that gape a little and a crease.
  tailored: `
  rise_ += 1.0 * smoothstep(0.004, 0.0, abs(abs(seam_) - 0.004));
  dye_ *= 1.0 - 0.35 * mark_(seam_, 0.0012);`,
  // Heavy trousers: patch pockets on the thighs, knees doubled, double-stitched.
  cargo: `
  float leg_ = step(2.5, part_);
  float patch_ = leg_ * (1.0 - smoothstep(0.052, 0.054, abs(seam_ - 0.012))) * (1.0 - smoothstep(0.082, 0.085, abs(down_ - 0.34)));
  float flap_ = patch_ * smoothstep(0.302, 0.298, down_);
  float knee_ = leg_ * smoothstep(0.052, 0.056, abs(seam_)) * (1.0 - smoothstep(0.085, 0.09, abs(down_ - 0.52)));
  rise_ += 2.2 * patch_ + 1.4 * flap_ + 1.2 * knee_;
  dye_ *= 1.0 - 0.1 * knee_ - 0.08 * flap_;
  dye_ = mix(dye_, dyeC, leg_ * mark_(abs(seam_) - 0.062, 0.0009) * step(0.5, fract(vRest.y * 160.0)) * 0.6);`,
  // A shirt with a tie, and a line of buttons under it.
  shirt: `
  float knot_ = smoothstep(0.0, -0.03, from_.y + 0.005);
  float tie_ = (1.0 - smoothstep(0.0, 0.0015, abs(from_.x) - mix(0.017, 0.012 + 0.09 * clamp(-from_.y - 0.05, 0.0, 0.3), knot_))) * step(0.0, vRest.z) * (1.0 - step(0.5, part_)) * step(from_.y, 0.072);
  dye_ = mix(dye_, dyeC * (0.8 + 0.35 * step(0.5, fract((from_.x + from_.y) * 45.0))), tie_);
  rise_ += 3.0 * tie_;`,
  // Crossed over the chest, something else showing within.
  crossed: `
  float open_ = clamp((from_.y + 0.155) / 0.16, 0.0, 1.0) * 0.085;
  float within_ = (1.0 - step(0.5, part_)) * step(0.0, vRest.z) * step(abs(from_.x), open_) * step(-0.155, from_.y);
  dye_ = mix(dye_, dyeB, within_);`,
  // A referee's: black and white, straight down.
  official: `
  float over_ = part_ < 0.5 ? vRest.x : (vRest.y + (side_of_ > 0.5 ? -1.0 : 1.0) * vRest.x) * 0.707;
  float bar_ = abs(fract(over_ / 0.058) - 0.5) * 0.058;
  float soft_edge_ = length(fwidth(vRest)) * 0.6 + 1e-5;
  dye_ = mix(dyeA, dyeB, smoothstep(0.0145 - soft_edge_, 0.0145 + soft_edge_, bar_));`,
  // An apron over a shirt: a bib and its strap.
  bib: `
  float wide_ = mix(0.17, 0.095, smoothstep(-0.18, -0.12, from_.y));
  float bib_ = (1.0 - step(0.5, part_)) * step(0.0, vRest.z) * (1.0 - smoothstep(0.0, 0.0015, abs(from_.x) - wide_)) * step(from_.y, -0.055);
  bib_ = max(bib_, (1.0 - step(0.5, part_)) * mark_(abs(from_.x) - 0.08, 0.012) * step(-0.055, from_.y));
  dye_ = mix(dye_, dyeB, bib_);
  rise_ += 2.0 * bib_;
  dye_ = mix(dye_, dyeC, bib_ * mark_(from_.y + 0.066, 0.0016));`,
} as const;
export type PatternName = keyof typeof patterns;
