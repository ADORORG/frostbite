import {
  Color,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  RedFormat,
  type Texture,
  Vector3,
} from "three";

import { matter } from "../people/matter.ts";
import { pictureOf } from "../people/pack.ts";
import { sheenOfSkin, underSkin } from "../people/skins.ts";
import { packed } from "./athlete.ts";
import { lightOf } from "./shape.ts";

// A wrestler's skin, in their own tone. One picture is kept for every face (how light each place is, its fine relief, the lips and the brows,
// four in one, without any colour), and everything of their own is laid over it here: tone, lips, brows, the shadow of a beard, hair cut to
// the scalp, a mask pulled over the head, gloves.

let picture: Texture | null | undefined;
function pictureOfFaces(): Texture | null {
  if (picture === undefined) {
    picture = pictureOf(packed.picture, false);
    if (picture !== null) picture.format = RedFormat;
  }
  return picture;
}

export interface FleshLook {
  // How much shadow a beard and a moustache leave (0 to 1).
  readonly beard: number;
  readonly brows: string;
  // What is over the head: nothing, a wrestler's mask, a ninja's cloth or bandages; and its colours.
  readonly cover: 0 | 1 | 2 | 3;
  readonly coverColours: readonly [string, string];
  // Where the left eye is (metres, as they rest) and half the space between the two.
  readonly eye: Vector3;
  readonly female: boolean;
  // Gloves' colour, if they have them on.
  readonly gloves: string | null;
  // How much hair shows as cut to the scalp (0 to 1).
  readonly scalp: number;
  readonly skin: string;
  readonly unit: number;
}

const shared = `
varying vec4 vMarks; varying vec4 vMarks2; varying float vHand;
uniform sampler2D picture; uniform vec3 skinTone; uniform vec3 lipTone; uniform vec3 browTone; uniform vec3 gloveTone;
uniform vec4 grown_; uniform vec4 eyeAt; uniform vec3 coverA; uniform vec3 coverB; uniform float cover;
float cloth_;`;

// What the picture says of a face; and, everywhere else, plain skin.
const seenFace = `
  vec2 tile_ = clamp(vUv, 0.003, 0.997) * 0.5;
  // (Plain skin until the browser has read the picture: nothing is there yet, not even black.)
  vec4 told_ = texture2D(picture, tile_);
  float light_ = mix(1.0, told_.r * 1.5, told_.a);
  float relief_ = mix(0.5, texture2D(picture, tile_ + vec2(0.5, 0.0)).r, told_.a);
  float lips_ = texture2D(picture, tile_ + vec2(0.0, 0.5)).r;
  float brow_ = texture2D(picture, tile_ + vec2(0.5, 0.5)).r;`;
const seenBody = `
  float light_ = 0.94 + 0.12 * cloud_(vRest * 26.0);
  float relief_ = 0.4 + 0.2 * cloud_(vRest * 420.0);
  float lips_ = 0.0, brow_ = 0.0;`;

const painted = `
  float dim_ = 1.0 - light_;
  vec3 own_ = skinTone * (1.0 - dim_ * vec3(0.72, 1.0, 1.1)) * (0.95 + 0.1 * soft_(vRest * 90.0));
  own_ *= 1.0 + vMarks2.z * vec3(0.26, -0.07, -0.1);
  own_ = mix(own_, skinTone * 0.55 + vec3(0.36, 0.2, 0.14), vMarks.y * 0.6);
  own_ = mix(own_, skinTone * 0.6 + vec3(0.36, 0.22, 0.19), vMarks.z * 0.8);
  own_ = mix(own_, lipTone * (0.8 + 0.4 * relief_), lips_ * 0.88);
  float in_ = vMarks.w * 5.0 - 1.0;
  float roots_ = smoothstep(0.32, 0.62, cloud_(vRest * 620.0));
  float scalp_ = smoothstep(-0.05, 0.3, in_ + (cloud_(vRest * 300.0) - 0.5) * 0.5) * grown_.x;
  own_ = mix(own_, browTone * 0.6, scalp_ * mix(0.62 + 0.38 * roots_, 0.96, step(0.97, grown_.x)));
  float shadow_ = clamp(vMarks2.x * grown_.y + vMarks2.y * grown_.y, 0.0, 1.0);
  own_ = mix(own_, mix(own_, browTone, 0.72), shadow_ * (0.35 + 0.65 * roots_));
  own_ = mix(own_, browTone, smoothstep(grown_.z, grown_.w, brow_) * 0.94);
  cloth_ = step(0.5, vHand) * step(0.0, gloveTone.x);
  own_ = mix(own_, gloveTone * (0.8 + 0.3 * cloud_(vRest * 150.0)), cloth_);
  diffuseColor.rgb = own_ * mix(vec3(0.3, 0.15, 0.11), vec3(1.0), smoothstep(0.05, 0.92, vMarks.x));`;

// A mask leaves the eyes and the mouth, each hole bound in the second colour; a ninja's cloth, only the eyes; bandages go round and round.
const covered = `
  if (cover > 0.5) {
    vec3 at_ = vRest - eyeAt.xyz;
    at_.x = abs(vRest.x) - eyeAt.x;
    float e_ = eyeAt.w;
    float ahead_ = smoothstep(-2.2, -1.2, at_.z / e_);
    float eye_ = length(vec2(at_.x / (1.02 * e_), (at_.y - 0.16 * at_.x) / (0.62 * e_)));
    float lip_ = length(vec2(vRest.x / (1.12 * e_), (at_.y + 2.36 * e_) / (0.62 * e_)));
    float hole_ = cover > 1.5 ? eye_ : min(eye_, lip_);
    if (cover > 1.5 && cover < 2.5) hole_ = max(abs(at_.y - 0.1 * e_) / (0.85 * e_), abs(vRest.x) / (2.6 * e_));
    float on_ = 1.0 - ahead_ * (1.0 - smoothstep(0.98, 1.04, hole_));
    vec3 dye_ = coverA;
    if (cover < 1.5) {
      float flame_ = 1.55 + 0.75 * abs(sin(atan(at_.y, at_.x) * 3.0)) + 0.2 * cloud_(vRest * 40.0);
      dye_ = mix(dye_, coverB, ahead_ * (1.0 - smoothstep(flame_ - 0.05, flame_ + 0.05, eye_)));
      dye_ = mix(dye_, coverB, ahead_ * (1.0 - smoothstep(1.36, 1.42, lip_)));
      dye_ = mix(dye_, coverB, line_(abs(vRest.x) - 0.02 * e_, 0.0014) * step(0.9 * e_, at_.y));
    }
    float weft_ = 0.5 + 0.5 * sin(vRest.y * 2600.0) * sin(vRest.x * 2600.0);
    if (cover > 2.5) {
      float wind_ = fract((vRest.y + 0.35 * vRest.x * sign(sin(vRest.y * 60.0))) * 46.0);
      dye_ *= 0.62 + 0.42 * smoothstep(0.0, 0.16, wind_) * smoothstep(1.0, 0.9, wind_);
    }
    dye_ *= (0.88 + 0.16 * weft_) * smoothstep(0.0, 0.7, vMarks.x + 0.1);
    diffuseColor.rgb = mix(diffuseColor.rgb, dye_, on_);
    cloth_ = max(cloth_, on_);
  }`;

const linear = (hex: string): Color => new Color(hex);

export interface Flesh {
  readonly body: MeshStandardMaterial;
  readonly face: MeshStandardMaterial;
}

export function fleshOf(look: FleshLook): Flesh {
  // (No skin is as light as paper.)
  const skin = linear(look.skin);
  skin.multiplyScalar(Math.min(1, 0.58 / Math.max(skin.r, skin.g, skin.b)));
  const light = lightOf(look.skin);
  // Dark lips are brown, pale ones rose.
  const lips = skin
    .clone()
    .multiply(new Color(0.86, 0.5, 0.5))
    .lerp(new Color(0.42, 0.13, 0.12), Math.min(0.6, light * 1.1));
  const [first, second] = look.coverColours;
  const uniforms = {
    browTone: { value: linear(look.brows).multiplyScalar(0.7) },
    cover: { value: look.cover },
    coverA: { value: linear(first) },
    coverB: { value: linear(second) },
    eyeAt: { value: [look.eye.x, look.eye.y, look.eye.z, look.unit] },
    gloveTone: {
      value: look.gloves === null ? new Color(-1, 0, 0) : linear(look.gloves),
    },
    grown_: {
      value: [
        look.scalp,
        look.beard,
        look.female ? 0.42 : 0.12,
        look.female ? 0.95 : 0.7,
      ],
    },
    lipTone: { value: lips },
    picture: { value: pictureOfFaces() },
    skinTone: { value: skin },
  };
  const made = (face: boolean): MeshStandardMaterial =>
    matter(
      new MeshPhysicalMaterial({ ...sheenOfSkin, roughness: 0.54 }),
      {},
      {
        colour: `${face ? seenFace : seenBody}${painted}${face ? covered : ""}`,
        glow: `if (cloth_ < 0.5) ${underSkin}`,
        head: shared,
        key: `flesh-${face ? "face" : "body"}`,
        laid: face,
        move: "vMarks = marks; vMarks2 = marks2; vHand = hand;",
        surface: `
  float fine_ = clamp(0.0016 / length(fwidth(vRest)), 0.0, 1.0);
  normal = bent_(normal, relief_ * ${face ? "0.0011" : "0.0005"} * fine_ * (1.0 - cloth_), 1.0);
  roughnessFactor = clamp(roughnessFactor - lips_ * 0.16 + scalp_ * 0.2 + (relief_ - 0.5) * 0.25 + cloth_ * 0.3, 0.2, 1.0);`,
        uniforms,
        vertexHead:
          "attribute vec4 marks; attribute vec4 marks2; attribute float hand;\nvarying vec4 vMarks; varying vec4 vMarks2; varying float vHand;",
      },
    );
  return { body: made(false), face: made(true) };
}
