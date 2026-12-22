import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Ivy, leaf by leaf: each leaf has the plant's own points, folds along its middle and curls at its edges, and every one is a green of
// its own; woody stems wander down the rock and the leaves lie over one another along them like tiles.
const outline: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.45, 0.12],
  [0.25, 0.38],
  [0.35, 0.63],
  [0, 1],
];

// A leaf a metre long, along +y from its stalk, facing +z.
export function ivyLeaf(): BufferGeometry {
  const points: number[] = [];
  const at = ([x, y]: readonly [number, number], side: number): number[] => [
    x * side,
    y,
    0.42 * x - 0.55 * x * x - 0.2 * y * y,
  ];
  for (const side of [1, -1])
    for (let i = 1; i + 1 < outline.length; i += 1) {
      const from = outline[i] ?? [0, 0];
      const to = outline[i + 1] ?? [0, 1];
      const heart = at([0, Math.min(1, Math.max(0, to[1] * 0.75))], 1);
      const before = at([0, Math.min(1, Math.max(0, from[1] * 0.75))], 1);
      const [a, b] =
        side > 0 ? [at(from, 1), at(to, 1)] : [at(to, -1), at(from, -1)];
      points.push(...(side > 0 ? before : heart), ...a, ...b);
      points.push(...before, ...(side > 0 ? b : a), ...heart);
    }
  const leaf = new BufferGeometry();
  leaf.setAttribute("position", new Float32BufferAttribute(points, 3));
  leaf.computeVertexNormals();
  return leaf;
}

const greens = ["#22351a", "#2e4620", "#3b5526", "#4b6330", "#5a6432"].map(
  (name) => new Color(name),
);
const bark = new Color("#3b2d20");

const random = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function coloured(shape: BufferGeometry, colour: Color, tone: number) {
  const { count } = shape.getAttribute("position");
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1)
    colours.set([colour.r * tone, colour.g * tone, colour.b * tone], i * 3);
  shape.setAttribute("color", new Float32BufferAttribute(colours, 3));
  for (const name of Object.keys(shape.attributes))
    if (!["position", "normal", "color"].includes(name))
      shape.deleteAttribute(name);
  return shape;
}

// Ivy hanging over a face of rock from `a` to `b` (metres, at the floor), `top` high, `out` being the way the face looks.
export function ivyOver(
  a: Vector3,
  b: Vector3,
  out: Vector3,
  top: number,
  seed: number,
): BufferGeometry {
  let n = seed * 53 + 1;
  const next = (): number => random((n += 1));
  const length = a.distanceTo(b);
  const place = (along: number, y: number, off: number): Vector3 =>
    a
      .clone()
      .lerp(b, along / length)
      .addScaledVector(out, off)
      .setY(y);
  const parts: BufferGeometry[] = [];
  const leaf = ivyLeaf();
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const face = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), out);
  const tilt = new Quaternion();
  const size = new Vector3();
  const trails = Math.round(length * 5);
  for (let t = 0; t < trails; t += 1) {
    // Thick at the sides, and few across the middle, where the fault is.
    const side = next() < 0.5 ? next() ** 1.8 * 0.42 : 1 - next() ** 1.8 * 0.42;
    const from = 0.04 + side * (length - 0.08);
    const deep = (0.35 + 1.5 * next() ** 1.6) * (0.5 + Math.abs(side - 0.5));
    const path = Array.from({ length: 6 }, (_, k) =>
      place(
        Math.max(
          0.03,
          Math.min(length - 0.03, from + (next() - 0.5) * 0.09 * k),
        ),
        top - 0.02 - (k / 5) * deep,
        0.1 + 0.03 * next(),
      ),
    );
    const curve = new CatmullRomCurve3(path);
    parts.push(
      coloured(
        new TubeGeometry(curve, 14, 0.005 + 0.006 * next(), 5).toNonIndexed(),
        bark,
        0.7 + 0.6 * next(),
      ),
    );
    const leaves = Math.round(curve.getLength() * 26);
    for (let k = 0; k < leaves; k += 1) {
      const along = (k + next()) / leaves;
      const wide = (0.055 + 0.055 * next()) * (1.15 - 0.55 * along);
      // Hanging down, off its stem to one side, tipped out from the wall.
      turn
        .copy(face)
        .multiply(
          tilt.setFromAxisAngle(
            new Vector3(0, 0, 1),
            Math.PI + (next() - 0.5) * 2.4,
          ),
        )
        .multiply(
          tilt.setFromAxisAngle(new Vector3(1, 0, 0), 0.15 + 0.6 * next()),
        );
      matrix.compose(
        curve.getPoint(along).addScaledVector(out, 0.012 + 0.03 * next()),
        turn,
        size.setScalar(wide),
      );
      parts.push(
        coloured(
          leaf.clone().applyMatrix4(matrix),
          greens[Math.floor(next() * greens.length)] ?? bark,
          0.75 + 0.5 * next(),
        ),
      );
    }
  }
  return mergeGeometries(parts) ?? new BufferGeometry();
}
