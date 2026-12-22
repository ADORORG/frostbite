import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { dressed } from "../treasures/looks.ts";
import { surfacing } from "../world/stone.ts";
import { chance } from "./vines.ts";

// The great tree of the sky garden: a trunk of roots grown together, twisting up and dividing, veins of light running up under its bark,
// and boughs hung with blossom that glows violet and rose and gold and lets its petals go.
export interface Tree {
  readonly group: Group;
  // The ends of its boughs, where petals fall from.
  readonly ends: readonly Vector3[];
}

// A blossom: five cupped petals round a heart.
function blossom(): BufferGeometry {
  const points: number[] = [];
  const colours: number[] = [];
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * Math.PI * 2;
    const at = (along: number, across: number, up: number): number[] => {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      return [c * along - s * across, up, s * along + c * across];
    };
    const [root, left, right, tip] = [
      at(0, 0, 0),
      at(0.55, -0.3, 0.16),
      at(0.55, 0.3, 0.16),
      at(1, 0, 0.42),
    ];
    points.push(...root, ...left, ...right, ...left, ...tip, ...right);
    colours.push(1, 1, 0.6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.8, 0.8, 1, 1, 1, 1);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(points, 3));
  shape.setAttribute("color", new Float32BufferAttribute(colours, 3));
  shape.computeVertexNormals();
  return shape;
}

const petalsOf = ["#c98aff", "#ff9ade", "#ffd48a", "#9fd0ff"].map(
  (name) => new Color(name),
);

export function buildTree(at: Vector3, amount: number): Tree {
  const group = new Group();
  const boughs: BufferGeometry[] = [];
  const ends: Vector3[] = [];
  const limb = (points: Vector3[], from: number, to: number): void => {
    const curve = new CatmullRomCurve3(points);
    const shape = new TubeGeometry(curve, 16, 1, 9);
    // A limb thins along its length.
    const position = shape.getAttribute("position");
    const centre = new Vector3();
    const point = new Vector3();
    for (let i = 0; i < position.count; i += 1) {
      const t = Math.floor(i / 10) / 16;
      curve.getPointAt(Math.min(1, t), centre);
      point.fromBufferAttribute(position, i).sub(centre);
      const knot = 1 + 0.14 * Math.sin(t * 21 + (i % 10) * 1.9);
      point.multiplyScalar((from + (to - from) * t) * knot).add(centre);
      position.setXYZ(i, point.x, point.y, point.z);
    }
    shape.computeVertexNormals();
    boughs.push(shape);
  };
  // Roots, up into the trunk, winding round one another.
  const crown = at.clone().add(new Vector3(0.1, 3.1, 0.1));
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * Math.PI * 2;
    const swing = a + 1.5;
    const r = 1.15 + 0.7 * chance(k + 5);
    limb(
      [
        at
          .clone()
          .add(
            new Vector3(Math.cos(a) * r * 1.35, -0.12, Math.sin(a) * r * 1.35),
          ),
        at
          .clone()
          .add(
            new Vector3(
              Math.cos(a + 0.12) * r * 0.75,
              0.16,
              Math.sin(a + 0.12) * r * 0.75,
            ),
          ),
        at
          .clone()
          .add(
            new Vector3(
              Math.cos(a + 0.45) * 0.5,
              0.9,
              Math.sin(a + 0.45) * 0.5,
            ),
          ),
        at
          .clone()
          .add(new Vector3(Math.cos(swing) * 0.32, 2, Math.sin(swing) * 0.32)),
        crown
          .clone()
          .add(new Vector3(Math.cos(swing) * 0.2, 0, Math.sin(swing) * 0.2)),
      ],
      0.16,
      0.24,
    );
  }
  for (let b = 0; b < 8; b += 1) {
    const a = (b / 8) * Math.PI * 2 + 0.5 * chance(b + 70);
    const reach = 2.1 + 1.6 * chance(b + 80);
    const end = crown
      .clone()
      .add(
        new Vector3(
          Math.cos(a) * reach,
          1 + 1.5 * chance(b + 90),
          Math.sin(a) * reach,
        ),
      );
    const bend = crown
      .clone()
      .lerp(end, 0.5)
      .add(new Vector3(0, 0.75, 0));
    limb([crown, bend, end], 0.2, 0.05);
    ends.push(end);
    for (let c = 0; c < 3; c += 1) {
      const w = a + (c - 1) * 0.8;
      const out = bend
        .clone()
        .lerp(end, 0.4 + 0.25 * c)
        .add(
          new Vector3(
            Math.cos(w) * 1.2,
            0.35 + 0.5 * chance(b * 3 + c),
            Math.sin(w) * 1.2,
          ),
        );
      limb([bend.clone().lerp(end, 0.2 + 0.25 * c), out], 0.07, 0.02);
      ends.push(out);
    }
  }
  const trunk = new Mesh(
    mergeGeometries(boughs),
    dressed(
      new MeshStandardMaterial({ ...surfacing("rock"), color: "#6a5668" }),
      `
  float vein_ = pow(0.5 + 0.5 * sin(vOwn.x * 9.0 + vOwn.z * 11.0 + vOwn.y * 2.6 + 1.6 * sin(vOwn.y * 2.0)), 26.0);
  totalEmissiveRadiance += mix(vec3(0.5, 0.25, 1.0), vec3(0.2, 0.9, 1.0), 0.5 + 0.5 * sin(vOwn.y)) * vein_ * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(vOwn.y * 1.8 - treasureTime * 1.7), 3.0)) * 0.9;`,
    ),
  );
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  const count = Math.round(1_500 + 2_300 * amount);
  const bloom = new InstancedMesh(
    blossom(),
    dressed(
      new MeshStandardMaterial({
        roughness: 0.6,
        side: DoubleSide,
        vertexColors: true,
      }),
      "totalEmissiveRadiance += diffuseColor.rgb * (0.34 + 0.10 * sin(treasureTime * 1.3 + vOwn.x * 3.0));",
    ),
    count,
  );
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const axis = new Vector3();
  const spot = new Vector3();
  const size = new Vector3();
  for (let k = 0; k < count; k += 1) {
    const end = ends[k % ends.length] ?? crown;
    // In clouds round the ends of the boughs, flatter below.
    const a = chance(k) * Math.PI * 2;
    const y = chance(k + 0.3) * 1.5 - 0.5;
    const r =
      Math.sqrt(Math.max(0, 1 - (y / 1.1) ** 2)) *
      (0.45 + 0.75 * chance(k + 0.6));
    spot.set(
      end.x + Math.cos(a) * r,
      end.y + y * 0.62,
      end.z + Math.sin(a) * r,
    );
    turn.setFromAxisAngle(
      axis
        .set(
          chance(k + 1.1) - 0.5,
          chance(k + 1.4) - 0.5,
          chance(k + 1.7) - 0.5,
        )
        .normalize(),
      chance(k + 2) * 5,
    );
    bloom.setMatrixAt(
      k,
      matrix.compose(spot, turn, size.setScalar(0.1 + 0.1 * chance(k + 3))),
    );
    bloom.setColorAt(
      k,
      petalsOf[
        Math.floor(chance(k % ends.length) * 2.4 + chance(k + 4) * 1.6)
      ] ?? new Color("#c98aff"),
    );
  }
  bloom.frustumCulled = false;
  bloom.castShadow = true;
  group.add(trunk, bloom);
  return { ends, group };
}
