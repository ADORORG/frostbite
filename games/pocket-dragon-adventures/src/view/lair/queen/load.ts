import { type Bone, type Group, type Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { bytesOf, textureOf } from "../../dragons/load.ts";
import packed from "./data/defu.json" with { type: "json" };

// Defu's body, read once from inside the game's own script: the public-domain human of the MakeHuman project (CC0), shaped, dressed and
// painted for her in `work/defu`: a skeleton with every joint of her fingers, the faces she can pull, and three pictures of her skin.
export interface QueenModel {
  readonly scene: Group;
  readonly head: Texture | null;
  // Fine relief (red), roughness (green) and cropped hair (blue) over her head.
  readonly look: Texture | null;
  readonly body: Texture | null;
}

let loading: Promise<QueenModel> | null = null;

export function loadQueen(): Promise<QueenModel> {
  loading ??= Promise.all([
    new GLTFLoader().parseAsync(bytesOf(packed.glb), ""),
    textureOf(packed.head, true),
    textureOf(packed.look, false),
    textureOf(packed.body, true),
  ]).then(([gltf, head, look, body]) => {
    for (const picture of [head, look, body])
      if (picture !== null) picture.anisotropy = 8;
    return { body, head, look, scene: gltf.scene };
  });
  return loading;
}

// Measured on her when she was made, from the joint of her head (metres).
export const measured = packed.info;
export const isBone = (part: { readonly type: string }): part is Bone =>
  part.type === "Bone";
