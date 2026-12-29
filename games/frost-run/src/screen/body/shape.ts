import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
  SRGBColorSpace,
} from "three";

import packed from "./data/cast.json" with { type: "json" };

// The heroes and those who watch them, as they were sculpted (`art/sculpt/`): each one solid worked out from round shapes that melt together,
// with its paint and its bones worked out from the same shapes. They are kept as text (the frame may load no files) and opened once.
export type CreatureName = keyof typeof packed;

export interface EyeSpec {
  readonly at: readonly number[];
  readonly dark: string;
  // Which way out it looks, in degrees from straight ahead.
  readonly out: number;
  readonly size: number;
  readonly white: string;
}

const bytes = (text: string): Uint8Array =>
  Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
const words = (text: string): Int16Array => new Int16Array(bytes(text).buffer);
export const at = (list: ArrayLike<number>, k: number): number => list[k] ?? 0;

// The numbers were kept as how far each is from the one before; `count` of them to a row.
function summed(steps: Int16Array, count: number): Float32Array {
  const out = new Float32Array(steps.length);
  let sum = 0;
  for (let k = 0; k < steps.length; k += 1) {
    sum = (k % count === 0 ? 0 : sum) + at(steps, k);
    out[k] = sum;
  }
  return out;
}

const made = new Map<CreatureName, BufferGeometry>();
export function shapeOf(name: CreatureName): BufferGeometry {
  const known = made.get(name);
  if (known !== undefined) return known;
  const { colours, faces, from, points, to, weights } = packed[name];
  const steps = words(points);
  const many = steps.length / 3;
  const place = summed(steps, many);
  const paint = bytes(colours);
  const hold = bytes(weights);
  const position = new Float32Array(many * 3);
  const colour = new Float32Array(many * 3);
  const glow = new Float32Array(many);
  const bones = new Uint8Array(many * 4);
  const share = new Float32Array(many * 4);
  const tint = new Color();
  for (let k = 0; k < many; k += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      const low = at(from, axis);
      position[k * 3 + axis] =
        low + (at(place, axis * many + k) / 4095) * (at(to, axis) - low);
    }
    tint.setRGB(
      at(paint, k) / 255,
      at(paint, many + k) / 255,
      at(paint, 2 * many + k) / 255,
      SRGBColorSpace,
    );
    tint.toArray(colour, k * 3);
    glow[k] = at(paint, 3 * many + k) / 255;
    const first = at(hold, 2 * many + k) / 255;
    bones.set([at(hold, k), at(hold, many + k)], k * 4);
    share.set([first, 1 - first], k * 4);
  }
  const shape = new BufferGeometry();
  const index = summed(words(faces), Number.POSITIVE_INFINITY);
  shape.setIndex(new BufferAttribute(Uint16Array.from(index), 1));
  shape.setAttribute("position", new BufferAttribute(position, 3));
  shape.setAttribute("color", new BufferAttribute(colour, 3));
  shape.setAttribute("glow", new BufferAttribute(glow, 1));
  shape.setAttribute("skinIndex", new BufferAttribute(bones, 4));
  shape.setAttribute("skinWeight", new BufferAttribute(share, 4));
  shape.computeVertexNormals();
  made.set(name, shape);
  return shape;
}

export const eyesOf = (name: CreatureName): readonly EyeSpec[] =>
  packed[name].eyes;

// The skeleton: every bone at rest turned the way the creature faces, so a turn written for one hero means the same on every other.
export function bonesOf(name: CreatureName): Bone[] {
  const list = packed[name].bones;
  const bones = list.map((one) => {
    const bone = new Bone();
    bone.name = one.name;
    return bone;
  });
  list.forEach((one, k) => {
    const bone = bones[k];
    const parent = list[one.parent];
    if (bone === undefined) return;
    const from = parent?.at ?? [];
    bone.position.set(
      at(one.at, 0) - at(from, 0),
      at(one.at, 1) - at(from, 1),
      at(one.at, 2) - at(from, 2),
    );
    bones[one.parent]?.add(bone);
  });
  return bones;
}
