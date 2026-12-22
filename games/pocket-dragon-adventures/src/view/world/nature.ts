import {
  type BufferGeometry,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  ShaderChunk,
  Vector2,
} from "three";

import { readModels } from "../treasures/load.ts";
import { treasureClock } from "../treasures/looks.ts";
import { bakedLook } from "./baked.ts";
import baked from "./data/nature.json" with { type: "json" };
import { pictured } from "./stone.ts";

// Everything that grows, modelled in Blender: the savanna's thorn trees, the sky garden's great tree, the leaves and blossom on them, the
// climbing vines' bark and leaves, and the butterfly.
export const nature = baked;
// The four cells of the leaf picture.
export const leafCells = { blossom: 1, broad: 2, thorn: 0, vine: 3 } as const;

export interface Leafy {
  // Added light and tint, in the fragment shader: `vOwn` is the place on the model, `leafTime` the clock.
  readonly tint?: string;
  // How far the tips move in the air, metres.
  readonly sway?: number;
  // Moves a whole hanging thing: `transformed` is the vertex, `whip` how hard it swings.
  readonly bend?: string;
  readonly whip?: { value: number };
}

// Lets a material's vertices move in the air.
export function swaying(
  material: MeshStandardMaterial,
  { bend = "", sway = 0, tint = "", whip = { value: 0 } }: Leafy,
): MeshStandardMaterial {
  material.customProgramCacheKey = () => `${bend}|${tint}|${String(sway)}`;
  const declared = `varying vec3 vOwn;\nuniform float leafTime;\nuniform float whip;`;
  const moved = `#include <begin_vertex>
  vOwn = position;
  transformed += ${sway.toFixed(3)} * vec3(sin(leafTime * 1.3 + position.x * 1.7 + position.y * 2.1), 0.5 * sin(leafTime * 1.9 + position.z * 2.3), cos(leafTime * 1.1 + position.z * 1.9 + position.y * 1.3));
  ${bend}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { leafTime: treasureClock, whip });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${declared}`)
      .replace("#include <begin_vertex>", moved);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${declared}`)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n${tint}`,
      );
    // A leaf is lit as part of its crown from both sides, so its light does not turn over with it.
    if (material.side === DoubleSide)
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        ShaderChunk.normal_fragment_begin.replace(
          "gl_FrontFacing ? 1.0 : - 1.0",
          "1.0",
        ),
      );
  };
  return material;
}

const leaves = {
  map: pictured(baked.leaves.map, true),
  normal: pictured(baked.leaves.normal, false),
};
export const leafLook = (more: Leafy): MeshStandardMaterial =>
  swaying(
    new MeshStandardMaterial({
      alphaTest: 0.42,
      map: leaves.map,
      normalMap: leaves.normal,
      normalScale: new Vector2(1, -1),
      roughness: 0.72,
      side: DoubleSide,
    }),
    more,
  );

type Grown = "AcaciaA" | "AcaciaB" | "GreatTree" | "butterfly";
const reading = new Map<Grown, Promise<ReadonlyMap<string, BufferGeometry>>>();
// The shapes of one of them, by name.
export function shapesOf(
  name: Grown,
): Promise<ReadonlyMap<string, BufferGeometry>> {
  const known = reading.get(name);
  if (known !== undefined) return known;
  const read = readModels(baked[name].model, () => null).then((models) => {
    const shapes = new Map<string, BufferGeometry>();
    for (const [part, model] of models) {
      const [mesh] = model.children;
      if (mesh instanceof Mesh) shapes.set(part, mesh.geometry);
    }
    return shapes;
  });
  reading.set(name, read);
  return read;
}

export const barkOf = (
  name: "AcaciaA" | "AcaciaB" | "GreatTree",
): MeshStandardMaterial => bakedLook(baked[name]);
