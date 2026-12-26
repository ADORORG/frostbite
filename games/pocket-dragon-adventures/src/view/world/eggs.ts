import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  MeshPhysicalMaterial,
  type Texture,
  Vector2,
} from "three";

import type { Rgb } from "../paint.ts";
import baked from "./data/eggs.json" with { type: "json" };
import { pictured } from "./stone.ts";

// The rare neon eggs, a thousand years old: dark shells carved and gilded by whoever laid them down here, split by hairline cracks, and lit
// from inside, each in its own colour (pink, cyan, green, violet, blue). Three were sculpted in Blender and baked onto the plain shape made
// here: one of dragon scales with a gold collar of runes, one of cut stone with spirals and bands of gold, and the Heart Egg, held in vines
// of gold round a great cut heart.
export const neon: readonly Rgb[] = [
  [1, 0.31, 0.72],
  [0.25, 0.91, 1],
  [0.29, 1, 0.6],
  [0.64, 0.36, 1],
  [0.31, 0.55, 1],
];
type Shell = keyof typeof baked;
// Which shell each of the colours has.
const shells: readonly Shell[] = [
  "heart",
  "runes",
  "scales",
  "scales",
  "runes",
];

// How wide an egg of height 1 is at a height: widest below its middle, round at the bottom, a little pointed at the top.
const acrossAt = (t: number): number =>
  Math.max(
    5e-4,
    0.372 *
      Math.pow(Math.max(0, 4 * t * (1 - t)), 0.5 + 0.12 * t * t) *
      (1.13 - 0.26 * t),
  );
// How far along its side, from bottom to top, each height is (0 to 1): the pictures are laid along the side, so nothing in them is stretched.
const fine = 200;
const sides = (() => {
  const along = [0];
  for (let k = 1; k <= fine; k += 1)
    along.push(
      (along[k - 1] ?? 0) +
        Math.hypot(acrossAt(k / fine) - acrossAt((k - 1) / fine), 1 / fine),
    );
  const all = along[fine] ?? 1;
  return along.map((far) => far / all);
})();
const heightAt = (share: number): number => {
  let k = sides.findIndex((far) => far >= share);
  if (k <= 0) return k === 0 ? 0 : 1;
  const [a, b] = [sides[k - 1] ?? 0, sides[k] ?? 1];
  k -= 1;
  return (k + (share - a) / Math.max(1e-9, b - a)) / fine;
};

// An egg of height 1 standing on its base, or the part of one between two shares of the way up its side; `edge` moves the points of a row
// (0 at the bottom of the part, `rows` at its top) up or down, for a broken shell.
export function eggShape(
  segments = 36,
  from = 0,
  to = 1,
  edge: (row: number, rows: number, around: number) => number = () => 0,
): BufferGeometry {
  const rows = Math.max(6, Math.round(segments * 0.66 * (to - from)));
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j += 1) {
    const share = from + ((to - from) * j) / rows;
    const y = heightAt(share);
    const r = acrossAt(y);
    for (let k = 0; k <= segments; k += 1) {
      const a = (k / segments) * Math.PI * 2;
      const lift = edge(j, rows, k % segments);
      position.push(Math.sin(a) * r, y + lift, Math.cos(a) * r);
      uv.push(1 - k / segments, 1 - share);
      if (j === rows || k === segments) continue;
      const at = j * (segments + 1) + k;
      const up = at + segments + 1;
      index.push(at, at + 1, up, at + 1, up + 1, up);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  // Joined up where the picture's two edges meet.
  const normal = shape.getAttribute("normal");
  for (let j = 0; j <= rows; j += 1) {
    const [a, b] = [j * (segments + 1), j * (segments + 1) + segments];
    const [x, y, z] = [
      normal.getX(a) + normal.getX(b),
      normal.getY(a) + normal.getY(b),
      normal.getZ(a) + normal.getZ(b),
    ];
    const long = Math.hypot(x, y, z) || 1;
    normal.setXYZ(a, x / long, y / long, z / long);
    normal.setXYZ(b, x / long, y / long, z / long);
  }
  return shape;
}

interface Pictures {
  readonly glow: Texture;
  readonly map: Texture;
  readonly normal: Texture;
  readonly orm: Texture;
}
const read = new Map<Shell, Pictures>();
function picturesOf(shell: Shell): Pictures {
  const known = read.get(shell);
  if (known !== undefined) return known;
  const { glow, map, normal, orm } = baked[shell];
  const pictures = {
    glow: pictured(glow, true),
    map: pictured(map, true),
    normal: pictured(normal, false),
    orm: pictured(orm, false),
  };
  read.set(shell, pictures);
  return pictures;
}

export function eggMaterial(colour: Rgb): MeshPhysicalMaterial {
  const { glow, map, normal, orm } = picturesOf(
    shells[neon.indexOf(colour)] ?? "scales",
  );
  return new MeshPhysicalMaterial({
    clearcoat: 0.5,
    clearcoatRoughness: 0.28,
    emissive: new Color().setRGB(colour[0], colour[1], colour[2], "srgb"),
    emissiveIntensity: 2.4,
    emissiveMap: glow,
    // The Depths keep their reflections low; the gold on the shells wants more of them.
    envMapIntensity: 2.4,
    map,
    metalness: 0.8,
    metalnessMap: orm,
    normalMap: normal,
    normalScale: new Vector2(1, -1),
    roughness: 1,
    roughnessMap: orm,
  });
}
