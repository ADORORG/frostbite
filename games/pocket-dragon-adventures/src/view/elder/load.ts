import type { Bone, BufferGeometry, Texture } from "three";

import { textureOf } from "../dragons/load.ts";
import { bonesFrom, placed as place, skinnedShape } from "../skinned.ts";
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

export const shapeOf = (part: ElderPart): BufferGeometry =>
  skinnedShape(packed[part]);
export const bonesOf = (): readonly Bone[] => bonesFrom(packed.bones);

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
