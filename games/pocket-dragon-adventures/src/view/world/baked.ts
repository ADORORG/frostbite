import {
  Color,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  Vector2,
} from "three";

import { pictured } from "./stone.ts";

// What a thing modelled in Blender looks like: its full, worn shape baked on to a light one as pictures: its colour, its bumps, and, where
// there are any, how rough and how much of it is metal (`orm`) and where it gives off light of its own (`glow`).
export interface Pictures {
  readonly map: string;
  readonly normal: string;
  readonly orm?: string;
  readonly glow?: string;
}

export function bakedLook(
  { glow, map, normal, orm }: Pictures,
  more: MeshStandardMaterialParameters = {},
  repeats = false,
): MeshStandardMaterial {
  const look = new MeshStandardMaterial({
    map: pictured(map, true, repeats),
    normalMap: pictured(normal, false, repeats),
    // The pictures are kept top row first, so a bump's up is their down.
    normalScale: new Vector2(1, -1),
    roughness: 0.88,
  });
  if (orm !== undefined) {
    const worn = pictured(orm, false, repeats);
    look.metalnessMap = worn;
    look.roughnessMap = worn;
    look.metalness = 1;
    look.roughness = 1;
  }
  if (glow !== undefined) {
    look.emissive = new Color("#ffffff");
    look.emissiveMap = pictured(glow, false, repeats);
  }
  look.setValues(more);
  return look;
}
