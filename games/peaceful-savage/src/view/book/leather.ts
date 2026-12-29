import { type MeshStandardMaterial, type Texture } from "three";

import { painted, type Tone } from "../palette.ts";

// Bookbinder's leather: a grain in it, worn pale where hands go, and gold pressed into it with hot tools. `tooled` lays the gold of a book
// on a shelf by where a place is on it (see art/things/build.py: the spine from 2 to 3 across, the boards from 0 to 1 and 4 to 5); `titled`
// lays the gold a pen has drawn (lettering.ts).
const grain = `
  float grain_ = soft_(vRest * 620.0) * 0.6 + soft_(vRest * 1500.0) * 0.4; float wear_ = soft_(vRest * 34.0 + 5.0);
  diffuseColor.rgb *= 0.72 + 0.34 * grain_; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.6 + 0.02, smoothstep(0.62, 0.85, wear_) * 0.4);`;
const gilt =
  "roughnessFactor = mix(roughnessFactor, 0.22, gold_); metalnessFactor = mix(metalnessFactor, 1.0, gold_); normal = bent_(normal, grain_ * 0.00018 * seen_(vRest.xy * 620.0) - gold_ * 0.0002, 1.0);";

export function tooled(tone: Tone): MeshStandardMaterial {
  return painted(
    tone,
    { color: "#ffffff", roughness: 0.52 },
    {
      colour: `${grain}
  float gold_ = 0.0; float part_ = floor(vUv.x); vec2 on_ = vec2(fract(vUv.x), vUv.y); float own_ = vOwn_;
  if (part_ > 1.5 && part_ < 3.5) {
    // The spine: a rule either side of every band, the title on its label, a flower in each panel.
    vec2 p_ = vec2((on_.x - 0.5) * 2.0, on_.y);
    for (int k = 0; k < 5; k += 1) { float at_ = 0.16 + 0.17 * float(k); gold_ = max(gold_, max(line_(p_.y - at_ - 0.021, 0.0018), line_(p_.y - at_ + 0.021, 0.0018))); }
    gold_ = max(gold_, max(line_(p_.y - 0.03, 0.002), line_(p_.y - 0.97, 0.002)));
    float label_ = step(0.70, p_.y) * step(p_.y, 0.81) * step(abs(p_.x), 0.93);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05, 0.012, 0.02), vec3(0.012, 0.03, 0.05), step(0.5, own_)), label_ * 0.9);
    vec2 row_ = vec2(p_.x * 6.0, (p_.y - 0.70) * 27.0); float word_ = step(0.28, hash_(vec3(floor(row_), floor(own_ * 97.0)))) * step(abs(p_.x), 0.62) * step(0.5, row_.y) * step(row_.y, 2.5);
    vec2 in_ = abs(fract(row_) - 0.5); gold_ = max(gold_, label_ * word_ * step(in_.x, 0.34) * step(in_.y, 0.27) * seen_(row_));
    float cell_ = fract((p_.y - 0.16) / 0.17) - 0.5; float a_ = atan(cell_ * 1.5, p_.x * 0.55); float r_ = length(vec2(p_.x * 0.55, cell_ * 1.5));
    float flower_ = (1.0 - smoothstep(0.0, 0.05, abs(r_ - 0.18 * (0.62 + 0.38 * abs(cos(a_ * (own_ < 0.5 ? 2.0 : 3.0))))))) * (1.0 - label_) * step(0.18, p_.y) * step(p_.y, 0.99);
    gold_ = max(gold_, flower_ * 0.85);
  } else {
    // The boards: a double rule, a corner piece in each corner, and a boss of leaves in the middle.
    vec2 e_ = min(on_, 1.0 - on_) * vec2(0.71, 1.0); float rim_ = min(e_.x, e_.y);
    gold_ = max(line_(rim_ - 0.05, 0.003), line_(rim_ - 0.064, 0.0012));
    float c_ = length(e_ - 0.075); gold_ = max(gold_, line_(c_ - 0.04 * (0.7 + 0.3 * cos(atan(e_.y - 0.075, e_.x - 0.075) * 8.0)), 0.0022));
    vec2 m_ = (on_ - 0.5) * vec2(0.71, 1.0); float t_ = atan(m_.y, m_.x); gold_ = max(gold_, line_(length(m_ * vec2(1.25, 1.0)) - 0.13 * (0.72 + 0.28 * abs(cos(t_ * 4.0))), 0.0026));
  }
  gold_ *= 0.6 + 0.4 * smoothstep(0.2, 0.7, wear_);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.55, 0.17), gold_);`,
      head: "varying float vOwn_;",
      key: "tooled",
      laid: true,
      move: `
  #ifdef USE_INSTANCING
    vOwn_ = fract(float(gl_InstanceID) * 0.618034);
  #else
    vOwn_ = 0.3;
  #endif`,
      surface: gilt,
      vertexHead: "varying float vOwn_;",
    },
  );
}

export function titled(tone: Tone): {
  readonly material: MeshStandardMaterial;
  press(on: Texture | null, colour: string): void;
} {
  const on = { value: null as Texture | null };
  const pressed = { value: 0 };
  const material = painted(
    tone,
    {
      color: "#5a2a20",
      emissive: "#ffffff",
      emissiveIntensity: 0,
      roughness: 0.5,
    },
    {
      colour: `${grain}
  float gold_ = 0.0; if (pressed > 0.5) { vec4 mark_ = texture2D(on, vUv); gold_ = max(mark_.r, mark_.b); }
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.6, 0.2), gold_);`,
      glow: "totalEmissiveRadiance += diffuseColor.rgb * (0.10 + 0.32 * gold_);",
      head: "uniform sampler2D on; uniform float pressed;",
      key: "titled",
      laid: true,
      surface: gilt,
      uniforms: { on, pressed },
    },
  );
  return {
    material,
    press(texture, colour) {
      on.value = texture;
      pressed.value = texture === null ? 0 : 1;
      material.color.set(colour);
    },
  };
}
