import {
  type BufferGeometry,
  Color,
  LatheGeometry,
  Mesh,
  type Material,
  MeshStandardMaterial,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { Surfacing } from "./stone.ts";

// The materials the Depths' furniture is made of, made once and shared: carved stone (the wall's own surfacing), dark iron, old wood,
// gold, glowing runes, and the warm coals of a lit brazier.
export interface Kit {
  readonly stone: MeshStandardMaterial;
  readonly darkStone: MeshStandardMaterial;
  readonly iron: MeshStandardMaterial;
  readonly wood: MeshStandardMaterial;
  readonly gold: MeshStandardMaterial;
  readonly rune: MeshStandardMaterial;
  readonly redRune: MeshStandardMaterial;
  readonly coals: MeshStandardMaterial;
  readonly crystal: MeshStandardMaterial;
  readonly lava: MeshStandardMaterial;
}

export function createKit(walls: Surfacing): Kit {
  const stone = new MeshStandardMaterial({
    map: walls.map,
    normalMap: walls.normalMap,
    roughnessMap: walls.roughnessMap,
  });
  const darkStone = stone.clone();
  darkStone.color = new Color("#7d8582");
  return {
    coals: new MeshStandardMaterial({
      color: "#2a1208",
      emissive: new Color("#ff5a14"),
      emissiveIntensity: 0,
      roughness: 0.9,
    }),
    crystal: new MeshStandardMaterial({
      color: "#9fe8ff",
      emissive: new Color("#3fc8ff"),
      emissiveIntensity: 1.3,
      metalness: 0.1,
      opacity: 0.9,
      roughness: 0.15,
      transparent: true,
    }),
    darkStone,
    gold: new MeshStandardMaterial({
      color: "#e2ad45",
      metalness: 1,
      roughness: 0.28,
    }),
    iron: new MeshStandardMaterial({
      color: "#2b2b2d",
      metalness: 0.8,
      roughness: 0.55,
    }),
    lava: new MeshStandardMaterial({
      color: "#200804",
      emissive: new Color("#ff5a1a"),
      emissiveIntensity: 2.2,
      roughness: 0.8,
    }),
    redRune: new MeshStandardMaterial({
      color: "#1d0b0a",
      emissive: new Color("#ff2a1e"),
      emissiveIntensity: 0.4,
      roughness: 0.7,
    }),
    rune: new MeshStandardMaterial({
      color: "#10201f",
      emissive: new Color("#46e6ff"),
      emissiveIntensity: 1.4,
      roughness: 0.7,
    }),
    stone,
    wood: new MeshStandardMaterial({ color: "#4a3020", roughness: 0.85 }),
  };
}

// A turned shape (a bowl, a column, a pedestal) from (radius, height) pairs, in metres.
export function turned(
  points: readonly (readonly [number, number])[],
  segments = 20,
): LatheGeometry {
  return new LatheGeometry(
    points.map(([r, y]) => new Vector2(r, y)),
    segments,
  );
}

// Merges pieces into one mesh of one material (indexed and unindexed pieces both taken).
export function solid(
  pieces: readonly BufferGeometry[],
  material: Material,
  shadows = true,
): Mesh {
  const mixed = pieces.some((piece) => piece.index === null);
  const ready = mixed
    ? pieces.map((piece) =>
        piece.index === null ? piece : piece.toNonIndexed(),
      )
    : [...pieces];
  // Only the attributes every piece has can be merged; the rest are dropped.
  const shared = ["position", "normal", "uv", "color"].filter((name) =>
    ready.every((piece) => piece.hasAttribute(name)),
  );
  for (const piece of ready)
    for (const name of Object.keys(piece.attributes))
      if (!shared.includes(name)) piece.deleteAttribute(name);
  const merged = ready.length === 1 ? ready[0] : mergeGeometries(ready, false);
  if (merged === undefined || merged === null)
    throw new Error("A piece of the Depths could not be put together.");
  const mesh = new Mesh(merged, material);
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  return mesh;
}
