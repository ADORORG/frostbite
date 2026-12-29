import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { scatter } from "../../world/scatter.ts";
import type { TreeKind } from "../../world/greens.ts";

// The island's four kinds of tree, each one shape about four metres tall: a trunk with boughs, and leaves in sprays set all round its
// crown, each spray lit as the crown is so the whole reads as one soft mass. With each corner goes what it is (bark or leaf) and how far it
// gives in the wind.

type Tint = readonly [string, string];

// A piece ready to join the rest: its colour, whether it is leaf (its card's own space in `card`), and how far it sways.
function dressed(
  shape: BufferGeometry,
  tint: string,
  leaf: number,
  sway: (y: number) => number,
): BufferGeometry {
  const at = shape.getAttribute("position");
  const { b, g, r } = new Color(tint);
  const tints = new Float32Array(at.count * 3);
  const kind = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 1) {
    tints.set([r, g, b], i * 3);
    kind.set([leaf, sway(at.getY(i))], i * 2);
  }
  shape.setAttribute("tint", new BufferAttribute(tints, 3));
  shape.setAttribute("kind", new BufferAttribute(kind, 2));
  return shape;
}

const limb = (
  from: Vector3,
  to: Vector3,
  thick: number,
  thin: number,
  tint: string,
): BufferGeometry => {
  const long = from.distanceTo(to);
  const made = new CylinderGeometry(thin, thick, long, 6, 1, true);
  made.translate(0, long / 2, 0);
  made.applyQuaternion(
    new Quaternion().setFromUnitVectors(
      new Vector3(0, 1, 0),
      to.clone().sub(from).normalize(),
    ),
  );
  made.translate(from.x, from.y, from.z);
  return dressed(made, tint, 0, (y) => (y / 4) ** 2 * 0.4);
};

// Sprays of leaves over a few round boughs: cards facing every way, their light taken from the middle of the crown outward.
function crown(
  boughs: readonly (readonly [number, number, number, number])[],
  many: number,
  big: number,
  [dark, bright]: Tint,
): BufferGeometry[] {
  const middle = new Vector3();
  for (const [x, y, z] of boughs) middle.add(new Vector3(x, y, z));
  middle.divideScalar(boughs.length);
  return Array.from({ length: many }, (_, n) => {
    const [bx, by, bz, br] = boughs[n % boughs.length] ?? [0, 3, 0, 1];
    const high = 1 - 2 * scatter(n, 61);
    const turn = n * 2.39996;
    const flat = Math.sqrt(1 - high * high);
    const way = new Vector3(Math.cos(turn) * flat, high, Math.sin(turn) * flat);
    const at = new Vector3(bx, by, bz).addScaledVector(
      way,
      br * (0.72 + 0.32 * scatter(n, 62)),
    );
    const size = big * (0.75 + 0.5 * scatter(n, 63));
    const card = new PlaneGeometry(size, size);
    card.applyMatrix4(
      new Matrix4().makeRotationFromQuaternion(
        new Quaternion()
          .setFromUnitVectors(new Vector3(0, 0, 1), way)
          .multiply(
            new Quaternion().setFromAxisAngle(
              new Vector3(0, 0, 1),
              scatter(n, 64) * 6.3,
            ),
          )
          .multiply(
            new Quaternion().setFromAxisAngle(
              new Vector3(1, 0, 0),
              (scatter(n, 65) - 0.5) * 1.5,
            ),
          ),
      ),
    );
    card.translate(at.x, at.y, at.z);
    const out = at.clone().sub(middle).normalize();
    const outs = card.getAttribute("normal");
    for (let i = 0; i < outs.count; i += 1) outs.setXYZ(i, out.x, out.y, out.z);
    const light = 0.35 * (out.y + 1) + 0.3 * scatter(n, 66);
    const tint = `#${new Color(dark).lerp(new Color(bright), light).getHexString()}`;
    return dressed(card, tint, 1 + scatter(n, 67), (y) => (y / 4) ** 2);
  });
}

const merged = (pieces: readonly BufferGeometry[]): BufferGeometry => {
  const plain = pieces.map((piece) => (piece.index === null ? piece : piece));
  return mergeGeometries([...plain]);
};

function spreading(
  many: number,
  big: number,
  bark: string,
  tint: Tint,
): BufferGeometry {
  const fork = new Vector3(0.05, 1.55, 0);
  const boughs = [
    [0, 3.35, 0, 1.0],
    [-0.95, 2.75, 0.25, 0.8],
    [0.95, 2.85, -0.2, 0.82],
    [0.15, 2.7, 0.95, 0.74],
    [-0.1, 2.75, -0.95, 0.76],
  ] as const;
  return merged([
    limb(new Vector3(0, -0.4, 0), fork, 0.24, 0.15, bark),
    ...boughs.map(([x, y, z]) =>
      limb(fork, new Vector3(x * 0.75, y - 0.2, z * 0.75), 0.1, 0.03, bark),
    ),
    ...crown(boughs, many, big, tint),
  ]);
}

function pine(rings: number): BufferGeometry {
  const pieces = [
    limb(
      new Vector3(0, -0.4, 0),
      new Vector3(0, 4.6, 0),
      0.17,
      0.03,
      "#4a3626",
    ),
  ];
  for (let ring = 0; ring < rings; ring += 1) {
    const f = ring / (rings - 1);
    const radius = 1.45 * (1 - f) + 0.2;
    const cone = new ConeGeometry(radius, 1.15 - f * 0.35, 14, 1, true);
    const at = cone.getAttribute("position");
    // Its edge hangs in points.
    for (let i = 0; i < at.count; i += 1)
      if (at.getY(i) < 0) {
        const jag = i % 2 === 0 ? 1.08 : 0.72;
        at.setXYZ(
          i,
          at.getX(i) * jag,
          at.getY(i) - (i % 2) * -0.18,
          at.getZ(i) * jag,
        );
      }
    cone.rotateY(ring * 0.7);
    cone.translate(0, 1.05 + f * 3.4, 0);
    cone.computeVertexNormals();
    const tint = new Color("#16331f").lerp(new Color("#2f5a34"), f * 0.8);
    pieces.push(
      dressed(cone, `#${tint.getHexString()}`, 0, (y) => (y / 5) ** 2 * 0.7),
    );
  }
  return merged(pieces);
}

function palm(fronds: number): BufferGeometry {
  const pieces: BufferGeometry[] = [];
  const spine = (t: number): Vector3 =>
    new Vector3(0.9 * t * t, 4.6 * t - 0.3, 0);
  for (let k = 0; k < 7; k += 1)
    pieces.push(
      limb(
        spine(k / 7),
        spine((k + 1) / 7),
        0.17 - k * 0.011,
        0.15 - k * 0.011,
        k % 2 === 0 ? "#8a6a48" : "#7a5c3e",
      ),
    );
  const top = spine(1);
  for (let k = 0; k < fronds; k += 1) {
    const turn = (k / fronds) * Math.PI * 2 + scatter(k, 68) * 0.4;
    const long = 2.3 + scatter(k, 69) * 0.5;
    const leaf = new PlaneGeometry(0.9, long, 2, 6);
    leaf.translate(0, long / 2, 0);
    leaf.rotateX(Math.PI / 2);
    const at = leaf.getAttribute("position");
    const lift = 0.5 + scatter(k, 70) * 0.35;
    for (let i = 0; i < at.count; i += 1) {
      const t = at.getZ(i) / long;
      at.setY(i, lift * t - 1.7 * t * t - Math.abs(at.getX(i)) * 0.55);
      at.setX(i, at.getX(i) * (1.05 - 0.5 * t));
    }
    leaf.rotateY(turn);
    leaf.translate(top.x, top.y, top.z);
    leaf.computeVertexNormals();
    pieces.push(
      dressed(leaf, k % 2 === 0 ? "#3f7a34" : "#5a8f3c", 3, (y) => y / 4),
    );
  }
  return merged(pieces);
}

// `amount` (0 to 1) says how many sprays to grow; fewer are made larger, so a crown is as full.
export function treeShape(kind: TreeKind, amount: number): BufferGeometry {
  const many = Math.round(70 + 170 * amount);
  const big = 1.25 - 0.5 * amount;
  if (kind === "pine") return pine(amount > 0.4 ? 7 : 5);
  if (kind === "palm") return palm(amount > 0.4 ? 13 : 9);
  return kind === "blossom"
    ? spreading(many, big, "#4a3530", ["#c0507a", "#ffc4d8"])
    : spreading(many, big, "#5a4230", ["#1f4a1c", "#7fa63a"]);
}
