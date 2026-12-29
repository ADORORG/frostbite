import { Color } from "three";

import type { HeroId } from "../../rules/constants.ts";
import type { Extra } from "../matter.ts";

// Maridium: the cloth of the four jackets, woven from the threads the family finds. Bold bands of triangles, chevrons and diamonds, each
// edged in gold line-work; and in the widest band something of the wearer's own: Daddy's diamonds, Mama's feathers, Kai's constellations
// joined like a circuit, Zora's kites. When the ancestors light it, light runs through every line of gold.
interface Weave {
  readonly colours: readonly [string, string, string];
  readonly ground: string;
  // Which of the four fields its widest band carries.
  readonly field: number;
}
const weaves: Readonly<Record<HeroId, Weave>> = {
  ali: {
    colours: ["#e2682a", "#189d95", "#b8302a"],
    field: 0,
    ground: "#3a1f74",
  },
  heerah: {
    colours: ["#c94a86", "#e8962f", "#6d3fb4"],
    field: 1,
    ground: "#0b5a62",
  },
  kai: {
    colours: ["#e8b23c", "#2fb1da", "#d9682a"],
    field: 2,
    ground: "#132c72",
  },
  zora: {
    colours: ["#128f97", "#f0c655", "#5a2d92"],
    field: 3,
    ground: "#d8691f",
  },
};

const pattern = `
uniform vec3 ground; uniform vec3 one; uniform vec3 two; uniform vec3 three; uniform vec3 trim; uniform float shine; uniform float field;
// A row of triangles, colours by turns, gold along their sides. Gives the gold in the last part.
vec4 teeth_(vec2 p, vec3 a, vec3 b) {
  float u = fract(p.x), k = abs(u - 0.5) * 2.0; float in_ = smoothstep(-0.02, 0.02, 1.0 - k - p.y);
  vec3 c = mix(b, mod(floor(p.x), 2.0) < 0.5 ? a : mix(a, b, 0.5), in_);
  return vec4(c, line_((1.0 - k - p.y) * 0.44, 0.03));
}
vec4 chevrons_(vec2 p, vec3 a, vec3 b) {
  float k = abs(fract(p.x) - 0.5) * 2.0; float s = p.y * 3.0 + k * 1.0; float w = fract(s);
  return vec4(mod(floor(s), 2.0) < 0.5 ? a : b, line_((min(w, 1.0 - w)) * 0.33, 0.022));
}
float star_(vec2 q, float r) { return max(0.0, 1.0 - length(q) / r) + 0.7 * max(0.0, 1.0 - (abs(q.x) * 9.0 + abs(q.y)) / (r * 2.6)) + 0.7 * max(0.0, 1.0 - (abs(q.y) * 9.0 + abs(q.x)) / (r * 2.6)); }
float link_(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return line_(length(p - a - d * t), 0.011); }
vec2 spot_(vec2 i) { return i + 0.18 + 0.64 * vec2(hash_(vec3(mod(i.x, 7.0), i.y, 1.0)), hash_(vec3(mod(i.x, 7.0), i.y, 5.0))); }
vec4 wide_(vec2 p) {
  vec3 c = ground * (0.88 + 0.24 * soft_(vec3(p * 2.0, 1.0)));
  if (field < 0.5) {
    vec2 q = vec2(fract(p.x * 0.5) - 0.5, p.y - 0.5); float d = abs(q.x) * 2.0 + abs(q.y) * 1.15;
    c = d < 0.17 ? one : d < 0.33 ? three : d < 0.5 ? two : c;
    return vec4(c, max(max(line_(d - 0.17, 0.014), line_(d - 0.33, 0.014)), max(line_(d - 0.5, 0.02), line_(d - 0.64, 0.012))));
  }
  if (field < 1.5) {
    vec2 q = vec2(fract(p.x * 0.75) - 0.5, p.y); float k = abs(q.x) * 2.0;
    float leaf = sin(clamp(q.y, 0.0, 1.0) * 3.1416) * 0.62; float in_ = smoothstep(0.0, 0.03, leaf - k);
    float barb = fract(q.y * 7.0 + k * 1.6);
    c = mix(c, mix(one, mix(two, three, smoothstep(0.45, 0.9, q.y)), smoothstep(0.1, 0.5, q.y)) * (0.75 + 0.35 * barb), in_);
    return vec4(c, max(line_((leaf - k) * 0.5, 0.016), max(line_(k * 0.5, 0.01) * step(0.02, q.y), line_(min(barb, 1.0 - barb) * 0.14, 0.006) * in_)));
  }
  if (field < 2.5) {
    vec2 s = p * vec2(0.8, 2.0); vec2 i = floor(s); float g = 0.0, lit = 0.0;
    vec2 here = spot_(i);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 n = i + vec2(x, y); vec2 at = spot_(n);
      lit += star_(s - at, 0.12);
      if (hash_(vec3(mod(n.x, 7.0), n.y, 8.0)) > 0.3) g = max(g, link_(s, at, spot_(n + vec2(1.0, 0.0))));
      if (hash_(vec3(mod(n.x, 7.0), n.y, 2.0)) > 0.55) g = max(g, link_(s, at, spot_(n + vec2(0.0, 1.0))));
    }
    c = mix(c, two, smoothstep(0.35, 0.9, cloud_(vec3(p * 1.3, 4.0))) * 0.5);
    return vec4(mix(c, vec3(1.0, 0.92, 0.7), min(1.0, lit)), max(g, min(1.0, lit)));
  }
  vec2 q = vec2(fract(p.x) - 0.5, p.y - 0.42); float k = abs(q.x) * 1.7 + (q.y > 0.0 ? q.y * 0.95 : -q.y * 1.35);
  c = k < 0.5 ? (q.x * q.y > 0.0 ? one : k < 0.25 ? two : three) : c;
  return vec4(c, max(line_(k - 0.5, 0.02), max(line_(q.x, 0.012), line_(q.y, 0.012)) * step(k, 0.5)));
}
vec4 maridium_(vec2 at) {
  bool arm = at.y > 0.5; float v = fract(at.y * 2.0); vec2 p = vec2(at.x * (arm ? 6.0 : 14.0), v);
  float rows[6]; rows[0] = 0.0; rows[1] = 0.13; rows[2] = 0.29; rows[3] = 0.62; rows[4] = 0.76; rows[5] = 0.9;
  if (arm) v = 1.0 - v;
  vec4 c;
  if (v < rows[1]) c = teeth_(vec2(p.x, v / 0.13), one, ground);
  else if (v < rows[2]) c = chevrons_(vec2(p.x, (v - rows[1]) / 0.16), two, three);
  else if (v < rows[3]) c = wide_(vec2(p.x, (v - rows[2]) / 0.33));
  else if (v < rows[4]) c = teeth_(vec2(p.x + 0.5, 1.0 - (v - rows[3]) / 0.14), three, two);
  else if (v < rows[5]) c = vec4(ground, 0.0);
  else c = teeth_(vec2(p.x, (v - rows[5]) / 0.1), one, ground);
  for (int k = 1; k < 6; k++) c.a = max(c.a, line_(v - rows[k], 0.0055));
  c.a = max(c.a, line_(v - 0.83, 0.003));
  return c;
}`;

export function jacketShader(hero: HeroId, shine: { value: number }): Extra {
  const weave = weaves[hero];
  const colour = (name: string) => ({ value: new Color(name) });
  return {
    colour: `
  vec4 woven = maridium_(vUv);
  float thread_ = 0.5 + 0.5 * sin(vUv.x * 900.0) * sin(vUv.y * 700.0);
  float fine_ = seen_(vUv * vec2(150.0, 120.0));
  diffuseColor.rgb *= mix(woven.rgb * mix(0.94, 0.8 + 0.3 * thread_, fine_), trim, woven.a);`,
    glow: `
  {
    float run_ = 0.55 + 0.45 * sin(savageClock * 2.6 - vUv.y * 40.0 + vUv.x * 6.0);
    totalEmissiveRadiance += trim * woven.a * (0.1 + shine * 2.6 * run_);
    totalEmissiveRadiance += woven.rgb * shine * 0.12;
  }`,
    head: pattern,
    key: "maridium",
    laid: true,
    surface: `
  roughnessFactor = mix(roughnessFactor, 0.25, woven.a);
  metalnessFactor = mix(metalnessFactor, 0.85, woven.a);
  normal = bent_(normal, woven.a * 0.0006, 1.0);`,
    uniforms: {
      field: { value: weave.field },
      ground: colour(weave.ground),
      one: colour(weave.colours[0]),
      shine,
      three: colour(weave.colours[2]),
      trim: colour("#eab64c"),
      two: colour(weave.colours[1]),
    },
  };
}
