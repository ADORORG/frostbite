import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  type Texture,
  Uint16BufferAttribute,
  Vector3,
} from "three";

import { bytesOf, textureOf } from "../dragons/load.ts";
import packed from "./data/elder.json" with { type: "json" };

// The ancient dragon, read once from inside the game's own script. It is the game's own beast, not one of the kit's: worked out in `work/elder`
// as a solid of round shapes melted together, its scales, plates, wrinkles and moss grown over that and painted into its pictures.
export type ElderPart = "claws" | "hide" | "wings";
export interface ElderPictures {
  readonly colour: Texture | null;
  readonly normal: Texture | null;
  readonly orm: Texture | null;
  readonly wing: Texture | null;
  readonly wingNormal: Texture | null;
  readonly wingOrm: Texture | null;
  readonly eye: Texture | null;
  readonly strand: Texture | null;
}

const place = (at: readonly number[]): Vector3 =>
  new Vector3(at[0] ?? 0, at[1] ?? 0, at[2] ?? 0);

// Measured on it when it was made (metres).
export const measures = {
  chin: place(packed.chin),
  eye: packed.eye,
  eyes: packed.eyes.map(place),
  nose: place(packed.nose),
  rings: packed.rings.map((ring) => ({
    at: place(ring.at),
    way: place(ring.way),
    wide: ring.wide,
  })),
} as const;

export function shapeOf(part: ElderPart): BufferGeometry {
  const from = packed[part];
  const shape = new BufferGeometry();
  const at = new Uint16Array(bytesOf(from.at));
  const spots = new Float32Array(at.length);
  for (let i = 0; i < at.length; i += 1)
    spots[i] = (from.low[i % 3] ?? 0) + ((at[i] ?? 0) / 65535) * from.span;
  shape.setAttribute("position", new Float32BufferAttribute(spots, 3));
  shape.setAttribute(
    "normal",
    new Float32BufferAttribute(
      Float32Array.from(new Int8Array(bytesOf(from.facing)), (n) => n / 127),
      3,
    ),
  );
  shape.setAttribute(
    "uv",
    new Float32BufferAttribute(
      Float32Array.from(new Uint16Array(bytesOf(from.uv)), (n) => n / 65535),
      2,
    ),
  );
  shape.setAttribute(
    "skinIndex",
    new Uint16BufferAttribute(new Uint8Array(bytesOf(from.bone)), 4),
  );
  shape.setAttribute(
    "skinWeight",
    new Float32BufferAttribute(
      Float32Array.from(new Uint8Array(bytesOf(from.weight)), (n) => n / 255),
      4,
    ),
  );
  shape.setIndex(
    new Uint16BufferAttribute(new Uint16Array(bytesOf(from.index)), 1),
  );
  return shape;
}

// Its bones, each where its joint is, all square to it at rest.
export function bonesOf(): readonly Bone[] {
  const bones: Bone[] = [];
  packed.bones.forEach((one, k) => {
    const bone = new Bone();
    bone.name = one.name;
    const up = packed.bones[one.up];
    bone.position.copy(place(one.at));
    if (up !== undefined) {
      bone.position.sub(place(up.at));
      bones[one.up]?.add(bone);
    }
    bones[k] = bone;
  });
  return bones;
}

let loading: Promise<ElderPictures> | null = null;
export function loadElder(): Promise<ElderPictures> {
  const { pictures } = packed;
  loading ??= Promise.all([
    textureOf(pictures.colour, true),
    textureOf(pictures.normal, false),
    textureOf(pictures.orm, false),
    textureOf(pictures.wing, true),
    textureOf(pictures.wingNormal, false),
    textureOf(pictures.wingOrm, false),
    textureOf(pictures.eye, true),
    textureOf(pictures.strand, true),
  ]).then(([colour, normal, orm, wing, wingNormal, wingOrm, eye, strand]) => {
    for (const picture of [colour, normal, orm, wing])
      if (picture !== null) picture.anisotropy = 8;
    return { colour, eye, normal, orm, strand, wing, wingNormal, wingOrm };
  });
  return loading;
}
