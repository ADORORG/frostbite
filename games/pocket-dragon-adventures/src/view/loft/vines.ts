import {
  type BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { dressed } from "../treasures/looks.ts";
import { ivyLeaf } from "../world/ivy.ts";

// The vines that fall in through the ceiling, thick enough for a dragon to climb: woody stems wound round one another, leaves all the way
// down them, and here and there a flower that glows. They sway a little, more toward their ends.
export const chance = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const greens = ["#2f5a1e", "#3f7428", "#549034", "#6ea83c"].map(
  (name) => new Color(name),
);
const barks = ["#4a3620", "#5c4628", "#3c2c1c"].map((name) => new Color(name));
const flowers = ["#ff8ae0", "#7af0ff", "#ffe27a"].map(
  (name) => new Color(name),
);

// The colour, and in its alpha how much of it is its own light.
function tinted(shape: BufferGeometry, colour: Color, glow: number) {
  const flat = shape.index === null ? shape : shape.toNonIndexed();
  const { count } = flat.getAttribute("position");
  const colours = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1)
    colours.set([colour.r, colour.g, colour.b, glow], i * 4);
  flat.setAttribute("color", new Float32BufferAttribute(colours, 4));
  for (const name of Object.keys(flat.attributes))
    if (!["position", "normal", "color"].includes(name))
      flat.deleteAttribute(name);
  return flat;
}

const matrix = new Matrix4();
const turn = new Quaternion();
const spin = new Quaternion();
const up = new Vector3(0, 1, 0);

// Hanging from y = 0 down to y = -`long`, spread over `wide` metres, `stems` of them.
export function hangingVines(
  long: number,
  wide: number,
  stems: number,
  seed = 0,
): Mesh {
  const pieces: BufferGeometry[] = [];
  const leaf = ivyLeaf();
  for (let s = 0; s < stems; s += 1) {
    const a = (s / stems) * Math.PI * 2 + chance(seed + s);
    const off = wide * (0.25 + 0.75 * chance(seed + s + 20));
    const length = long * (s < 3 ? 1 : 0.45 + 0.5 * chance(seed + s + 40));
    const winds = 1.6 + chance(seed + s + 60);
    const points = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12;
      const w = a + t * winds * Math.PI * 2;
      const r =
        off * (1 - 0.72 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5));
      return new Vector3(Math.cos(w) * r, -length * t, Math.sin(w) * r);
    });
    const curve = new CatmullRomCurve3(points);
    const thick = s < 3 ? 0.052 : 0.026 + 0.012 * chance(s);
    pieces.push(
      tinted(
        new TubeGeometry(curve, 44, thick, 6),
        barks[s % barks.length] ?? new Color("#4a3620"),
        0,
      ),
    );
    const leaves = Math.round(length * (s < 3 ? 13 : 17));
    for (let k = 0; k < leaves; k += 1) {
      const n = seed * 31 + s * 97 + k;
      const at = curve.getPoint((k + chance(n)) / leaves);
      const around = chance(n + 1) * Math.PI * 2;
      const flower = chance(n + 9) > 0.93;
      const size = flower ? 0.075 : 0.13 + 0.13 * chance(n + 2);
      const petals = flower ? 5 : 1;
      for (let p = 0; p < petals; p += 1) {
        const face = around + (p / petals) * Math.PI * 2 * (petals > 1 ? 1 : 0);
        turn
          .setFromAxisAngle(up, face)
          .multiply(
            spin.setFromAxisAngle(
              new Vector3(1, 0, 0),
              flower ? 1.1 : 1.9 + 0.7 * chance(n + 3),
            ),
          );
        const piece = leaf
          .clone()
          .applyMatrix4(
            matrix.compose(
              at
                .clone()
                .add(
                  new Vector3(
                    Math.sin(around) * thick,
                    0,
                    Math.cos(around) * thick,
                  ),
                ),
              turn,
              new Vector3(size * 1.3, size * 1.6, size * 1.3),
            ),
          );
        const colour = flower
          ? (flowers[n % 3] ?? new Color("#ffffff"))
          : (greens[n % greens.length] ?? new Color("#3f7428"))
              .clone()
              .multiplyScalar(0.7 + 0.6 * chance(n + 4));
        pieces.push(tinted(piece, colour, flower ? 1 : 0.06));
      }
    }
  }
  const mesh = new Mesh(
    mergeGeometries(pieces),
    dressed(
      new MeshStandardMaterial({
        roughness: 0.62,
        side: DoubleSide,
        vertexColors: true,
      }),
      "totalEmissiveRadiance += vColor.rgb * vColor.a * (1.0 + 0.4 * sin(treasureTime * 2.0 + vOwn.y * 5.0));\n  diffuseColor.a = 1.0;",
    ),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
