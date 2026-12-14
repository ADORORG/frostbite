import {
  Color,
  type DataTexture,
  DoubleSide,
  type Material,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
} from "three";

import type { DragonLook } from "./look.ts";
import { mix, type Rgb } from "./paint.ts";

// What a dragon is made of. Fur is soft with a velvet sheen at its edges (the light catching the tips of the hairs); a hatchling's coat is
// glossy, like a new toy; the shirt and bandana are matt cloth with a little sheen; the chain is polished gold; the eyes are wet.
export interface Materials {
  // Fur with a painted picture (the head, the limbs, the tail): give it the picture.
  readonly painted: (map: DataTexture) => Material;
  // Fur and horn coloured by the colour of each corner (tufts, lids, claws, horns).
  readonly tinted: Material;
  readonly cloth: (map: DataTexture) => Material;
  readonly gold: Material;
  readonly eye: (map: DataTexture) => Material;
  readonly membrane: Material;
  readonly mouth: Material;
  // Every material made, so the dragon can be thrown away cleanly.
  readonly all: () => readonly Material[];
}

const colour = (c: Rgb): Color => new Color().setRGB(c[0], c[1], c[2], "srgb");

export function createMaterials(look: DragonLook): Materials {
  const made: Material[] = [];
  const keep = <T extends Material>(material: T): T => {
    made.push(material);
    return material;
  };
  const glossy = look.gloss;
  const furLike = (
    extra: Partial<MeshPhysicalMaterial>,
  ): MeshPhysicalMaterial => {
    const material = new MeshPhysicalMaterial({
      clearcoat: glossy * 0.7,
      clearcoatRoughness: 0.3,
      roughness: 0.66 - glossy * 0.36,
      sheen: 0.4 * (1 - glossy),
      sheenColor: colour(mix(look.fur, [1, 0.9, 0.75], 0.35)),
      sheenRoughness: 0.5,
    });
    Object.assign(material, extra);
    return keep(material);
  };
  const tinted = furLike({ vertexColors: true });
  const painted = (map: DataTexture): Material => furLike({ map });
  const cloth = (map: DataTexture): Material =>
    keep(
      new MeshPhysicalMaterial({
        map,
        roughness: 0.9,
        sheen: 0.22,
        sheenColor: new Color("#e8d3b0"),
        sheenRoughness: 0.7,
      }),
    );
  const gold = keep(
    new MeshStandardMaterial({
      color: new Color("#f0b94a"),
      envMapIntensity: 1.4,
      metalness: 1,
      roughness: 0.24,
    }),
  );
  const eye = (map: DataTexture): Material =>
    keep(
      new MeshPhysicalMaterial({
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        map,
        roughness: 0.18,
      }),
    );
  const membrane = keep(
    new MeshStandardMaterial({
      roughness: 0.62,
      side: DoubleSide,
      vertexColors: true,
    }),
  );
  const mouth = keep(
    new MeshStandardMaterial({ color: new Color("#3a0f0a"), roughness: 0.7 }),
  );
  return {
    all: () => made,
    cloth,
    eye,
    gold,
    membrane,
    mouth,
    painted,
    tinted,
  };
}
