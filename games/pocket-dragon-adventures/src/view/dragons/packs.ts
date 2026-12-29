import tiger from "./data/tiger.json" with { type: "json" };
import blinky from "./data/blinky.json" with { type: "json" };
import pinky from "./data/pinky.json" with { type: "json" };
import lightning from "./data/lightning.json" with { type: "json" };
import light from "./data/light.json" with { type: "json" };
import speed from "./data/speed.json" with { type: "json" };
import shadow from "./data/shadow.json" with { type: "json" };
import twoFace from "./data/twoFace.json" with { type: "json" };
import acid from "./data/acid.json" with { type: "json" };
import ghost from "./data/ghost.json" with { type: "json" };
import ice from "./data/ice.json" with { type: "json" };
import jelly from "./data/jelly.json" with { type: "json" };
import lava from "./data/lava.json" with { type: "json" };
import panda from "./data/panda.json" with { type: "json" };
import space from "./data/space.json" with { type: "json" };
import tree from "./data/tree.json" with { type: "json" };
import water from "./data/water.json" with { type: "json" };

// Every Pocket Dragon's packed model, by id: the model as base64 (meshes and skeleton, without animations, morph targets or textures) and
// each of its materials' textures as small JPEG (or PNG) data, with whether the material is see-through and two-sided. Made from the
// official files by the packing step described in the README.
export interface PackedMaterial {
  readonly map?: string;
  readonly normalMap?: string;
  readonly blend: boolean;
  readonly double: boolean;
}

export interface PackedDragon {
  readonly glb: string;
  readonly materials: Readonly<Record<string, PackedMaterial>>;
}

export const packs = {
  tiger,
  blinky,
  pinky,
  lightning,
  light,
  speed,
  shadow,
  twoFace,
  acid,
  ghost,
  ice,
  jelly,
  lava,
  panda,
  space,
  tree,
  water,
} satisfies Record<string, PackedDragon>;
