import type { Texture } from "three";

import { textureOf } from "../dragons/load.ts";
import { placed } from "../skinned.ts";
import packed from "./data/glitchy.json" with { type: "json" };

// Glitchy, the baby dragon of the other game (Pocket Dragon: Glitchy's Quest), in three dimensions: mint, white underneath, with cream horns,
// hot pink spikes, lavender wings, and a tail that breaks into squares. This game's own model, sculpted the way the ancient dragon was.
export interface GlitchyPictures {
  readonly colour: Texture | null;
  readonly normal: Texture | null;
  readonly orm: Texture | null;
  readonly wing: Texture | null;
  readonly wingNormal: Texture | null;
  readonly wingOrm: Texture | null;
  readonly eye: Texture | null;
}
export { packed };
export const eyes = packed.eyes.map(placed);
export const eyeSize = packed.eye;

let loading: Promise<GlitchyPictures> | null = null;
export function loadGlitchy(): Promise<GlitchyPictures> {
  const { pictures } = packed;
  loading ??= Promise.all([
    textureOf(pictures.colour, true),
    textureOf(pictures.normal, false),
    textureOf(pictures.orm, false),
    textureOf(pictures.wing, true),
    textureOf(pictures.wingNormal, false),
    textureOf(pictures.wingOrm, false),
    textureOf(pictures.eye, true),
  ]).then(([colour, normal, orm, wing, wingNormal, wingOrm, eye]) => {
    for (const picture of [colour, normal, orm])
      if (picture !== null) picture.anisotropy = 8;
    return { colour, eye, normal, orm, wing, wingNormal, wingOrm };
  });
  return loading;
}
