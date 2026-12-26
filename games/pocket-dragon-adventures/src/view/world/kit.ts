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

import { faced } from "./faced.ts";
import { spans, surfacing } from "./stone.ts";

// The materials the Depths' furniture is made of, made once and shared: carved stone (plain rock, with no joints in it), dark iron, old wood,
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

export function createKit(): Kit {
  const stone = new MeshStandardMaterial({ ...surfacing("rock") });
  const darkStone = stone.clone();
  darkStone.color = new Color("#c2c4bd");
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
  const shape = new LatheGeometry(
    points.map(([r, y]) => new Vector2(r, y)),
    segments,
  );
  // The rock's picture goes round it a whole number of times, and up it at its true size.
  const widest = Math.max(...points.map(([r]) => r));
  const round = Math.max(1, Math.round((widest * 2 * Math.PI) / spans.rock));
  const long = points.reduce((sum, [r, y], k) => {
    const [r0, y0] = points[k - 1] ?? [r, y];
    return sum + Math.hypot(r - r0, y - y0);
  }, 0);
  const uv = shape.getAttribute("uv");
  for (let i = 0; i < uv.count; i += 1)
    uv.setXY(i, uv.getX(i) * round, (uv.getY(i) * long) / spans.rock);
  shape.userData.wrapped = true;
  return shape;
}

// Merges pieces into one mesh of one material (indexed and unindexed pieces both taken), rock laid over with its picture at its true size.
export function solid(
  pieces: readonly BufferGeometry[],
  material: Material,
  shadows = true,
): Mesh {
  const rock =
    material instanceof MeshStandardMaterial && material.map !== null;
  const mixed = pieces.some((piece) => piece.index === null);
  const ready = pieces.map((piece) =>
    rock && piece.userData.wrapped !== true
      ? faced(piece)
      : (rock || mixed) && piece.index !== null
        ? piece.toNonIndexed()
        : piece,
  );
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
