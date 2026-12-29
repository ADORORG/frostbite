import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  SphereGeometry,
  Uint16BufferAttribute,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { scalpOf } from "../hair/roots.ts";
import { noise } from "../matter.ts";
import {
  bindingsOf,
  coarser,
  type PackedPerson,
  placeOf,
  shapeOf,
} from "../pack.ts";
import { danceJoint } from "./steps.ts";

// The figures a crowd is made of: people from the same files as anybody else, in far fewer triangles, all of one piece, with hair hung on
// their heads. Which part of them each corner belongs to is kept with it, so each of them has a skin, a top, trousers and hair of their
// own colours.

// What a corner is painted with: its own colour, or one of the wearer's.
export const dyes = { fixed: 0, top: 1, bottom: 2, skin: 3, hair: 4 } as const;
export type Dye = keyof typeof dyes;

const up = new Vector3(0, 1, 0);

function plainOf(
  shape: BufferGeometry,
  colour: string,
  dye: Dye,
  hung?: string,
): BufferGeometry {
  const plain = new BufferGeometry();
  const at = shape.getAttribute("position");
  if (hung === undefined) {
    plain.setAttribute("bone", shape.getAttribute("skinIndex"));
    plain.setAttribute("much", shape.getAttribute("skinWeight"));
  } else {
    const bone = new Uint16Array(at.count * 4);
    const much = new Float32Array(at.count * 4);
    for (let i = 0; i < at.count; i += 1) {
      bone[i * 4] = danceJoint(hung);
      much[i * 4] = 1;
    }
    plain.setAttribute("bone", new Uint16BufferAttribute(bone, 4));
    plain.setAttribute("much", new Float32BufferAttribute(much, 4));
  }
  const { b, g, r } = new Color(colour);
  const tint = new Float32Array(at.count * 4);
  for (let i = 0; i < at.count; i += 1) tint.set([r, g, b, dyes[dye]], i * 4);
  plain.setAttribute("tint", new Float32BufferAttribute(tint, 4));
  plain.setAttribute("position", at);
  plain.setAttribute("normal", shape.getAttribute("normal"));
  plain.setIndex(shape.index);
  return plain;
}

export interface FigureHair {
  // Round tufts (1) for a cloud of curls, long ones (4) for locs.
  readonly long?: number;
  readonly many: number;
  readonly size: number;
  readonly spread?: readonly [number, number, number];
  readonly up?: number;
}

// How a skull lies in the space its joint was modelled in, back in the space the body was modelled in.
const skull = (packed: PackedPerson): Matrix4 =>
  (bindingsOf(packed).get("head") ?? new Matrix4()).clone().invert();

// Hair of so many tufts round a head, each standing out from it.
function tufts(
  packed: PackedPerson,
  look: FigureHair,
  coarse: boolean,
): BufferGeometry[] {
  const { long = 1, spread = [0.13, 0.12, 0.125] } = look;
  const many = coarse ? Math.round(look.many / 4) : look.many;
  const size = coarse ? look.size * 1.9 : look.size;
  const random = noise(3);
  const at = placeOf(packed.hair.centre).applyMatrix4(skull(packed));
  at.add(new Vector3(0, look.up ?? 0.03, -0.022));
  return Array.from({ length: many }, (_, k) => {
    const high = 1 - ((k + 0.5) / many) * 1.3;
    const a = k * 2.39996;
    const flat = Math.sqrt(Math.max(0, 1 - high * high));
    const way = new Vector3(Math.cos(a) * flat, high, Math.sin(a) * flat);
    const face = way.z > 0.15 && way.y < 0.42;
    const one = new SphereGeometry(
      face ? 0.0001 : size * (0.8 + random() * 0.45),
      coarse ? 5 : 6,
      coarse ? 3 : 4,
    );
    one.scale(1, long * (0.8 + random() * 0.4), 1);
    one.applyQuaternion(new Quaternion().setFromUnitVectors(up, way));
    one.translate(
      at.x + way.x * spread[0],
      at.y + way.y * spread[1],
      at.z + way.z * spread[2],
    );
    return plainOf(one, "#1d100b", "hair", "head");
  });
}

// Hair close to the head, over the whole scalp it was measured on: by itself a crop, and under locs or a cloud what keeps a figure from
// being bald between them.
function close(
  packed: PackedPerson,
  thick: number,
  many: number,
): BufferGeometry[] {
  const home = skull(packed);
  const { roots } = scalpOf(packed);
  const every = Math.max(1, Math.floor(roots.length / many));
  return roots
    .filter((_, k) => k % every === 0)
    .map(({ at, out }) => {
      const one = new SphereGeometry(thick, 6, 4);
      one.scale(1, 0.6, 1);
      one.applyQuaternion(new Quaternion().setFromUnitVectors(up, out));
      one.translate(at.x, at.y, at.z);
      one.applyMatrix4(home);
      return plainOf(one, "#1d100b", "hair", "head");
    });
}

const paints: Readonly<Record<string, readonly [string, Dye]>> = {
  arms: ["#8a5636", "skin"],
  bare: ["#8a5636", "skin"],
  bottom: ["#2a2a3a", "bottom"],
  face: ["#8a5636", "skin"],
  shoes: ["#e8e2d6", "fixed"],
  top: ["#7a4ae0", "top"],
};

// Somebody as one shape. `cell` is how coarse (metres): 0.012 for a front row, 0.02 from ten steps off, 0.05 far away.
export function figureOf(
  packed: PackedPerson,
  hair: FigureHair | null,
  cell: number,
): BufferGeometry {
  const joints = packed.names.map(danceJoint);
  const coarse = cell > 0.06;
  const parts = packed.parts.flatMap((part) => {
    const paint = paints[part.name];
    if (paint === undefined) return [];
    const shape = coarser(
      shapeOf(part, (joint) => joints[joint] ?? 0),
      part.name === "face"
        ? coarse
          ? 0.026
          : Math.min(cell * 0.5, 0.012)
        : cell,
    );
    return [plainOf(shape, paint[0], paint[1])];
  });
  const made = mergeGeometries([
    ...parts,
    ...close(packed, coarse ? 0.034 : 0.018, coarse ? 32 : 110),
    ...(hair === null ? [] : tufts(packed, hair, coarse)),
  ]);
  for (const part of parts) part.dispose();
  return made;
}
