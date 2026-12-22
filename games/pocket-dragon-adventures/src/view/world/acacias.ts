import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";

import { noise } from "../paint.ts";
import { barkOf, leafLook, shapesOf } from "./nature.ts";
import { heightAt } from "./relief.ts";

// What grows on the savanna: dry gold grass in drifts, and flat-topped trees.
const random = (n: number): number => {
  const s = Math.sin(n * 91.3 + 17.7) * 43758.5453;
  return s - Math.floor(s);
};

// One tuft of dry grass: long thin blades from one root, arching over.
export function tuftShape(): BufferGeometry {
  const points: number[] = [];
  for (let b = 0; b < 11; b += 1) {
    const a = b * 2.4;
    const lean = 0.12 + 0.3 * random(b);
    const high = 0.55 + 0.45 * random(b + 40);
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const at = (t: number, side: number): number[] => {
      const thin = 0.011 * (1 - t * t);
      return [
        cx * (0.03 + lean * t * t) - cz * side * thin,
        high * t * (1 - 0.16 * t * t),
        cz * (0.03 + lean * t * t) + cx * side * thin,
      ];
    };
    for (const [t0, t1] of [
      [0, 0.45],
      [0.45, 0.8],
      [0.8, 1],
    ] as const) {
      points.push(...at(t0, -1), ...at(t0, 1), ...at(t1, 1));
      if (t1 < 1) points.push(...at(t0, -1), ...at(t1, 1), ...at(t1, -1));
    }
  }
  const tuft = new BufferGeometry();
  tuft.setAttribute("position", new Float32BufferAttribute(points, 3));
  tuft.computeVertexNormals();
  return tuft;
}

const golds = ["#c9a050", "#b58a3c", "#d8b868", "#9c8440"].map(
  (name) => new Color(name),
);
const matrix = new Matrix4();
const turn = new Quaternion();
const up = new Vector3(0, 1, 0);

export function dryGrass(
  count: number,
  centre: Vector3,
  bare: (x: number, z: number) => boolean,
): InstancedMesh {
  const grass = new InstancedMesh(
    tuftShape(),
    new MeshStandardMaterial({ roughness: 0.85, side: DoubleSide }),
    count,
  );
  for (let i = 0; i < count; i += 1) {
    // In drifts, thicker here and there.
    const a = random(i) * Math.PI * 2;
    const r = 3 + 34 * random(i + 0.5) ** 0.8;
    const x = centre.x - 5 + Math.cos(a) * r;
    const z = centre.z + Math.sin(a) * r;
    const thick = noise(x * 0.35, z * 0.35, 6);
    const size = bare(x, z) || thick < 0.36 ? 0 : 0.55 + thick * 0.75;
    matrix.compose(
      new Vector3(x, heightAt(x, z) - 0.03, z),
      turn.setFromAxisAngle(up, random(i * 3) * 6.28),
      new Vector3(size, size * (0.8 + 0.4 * random(i * 7)), size),
    );
    grass.setMatrixAt(i, matrix);
    grass.setColorAt(i, golds[i % golds.length] ?? new Color("#c9a050"));
  }
  grass.receiveShadow = true;
  return grass;
}

// The flat-topped trees, each one of two that were grown in Blender, bark and all, turned and sized its own way.
export function acacias(
  places: readonly Vector3[],
  amount: number,
  // How high the ground is there.
  ground: (place: Vector3) => number = ({ x, z }) => heightAt(x, z),
): Group {
  const group = new Group();
  (["AcaciaA", "AcaciaB"] as const).forEach((kind, which) => {
    const mine = places.filter((_, k) => k % 2 === which);
    const wood = barkOf(kind);
    const green = leafLook({
      sway: 0.035,
      // Light through the leaves, and some drier than others.
      tint: `diffuseColor.rgb *= mix(vec3(0.92, 1.0, 0.72), vec3(1.35, 1.12, 0.62), 0.5 + 0.5 * sin(vOwn.x * 2.3 + vOwn.z * 3.1));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.34, 0.26, 0.10);`,
    });
    void shapesOf(kind).then((shapes) => {
      for (const [name, look] of [
        [kind, wood],
        [`${kind}Leaves`, green],
      ] as const) {
        const shape = shapes.get(name);
        if (shape === undefined) continue;
        if (look === green)
          shape.setDrawRange(
            0,
            Math.round(
              ((shape.index?.count ?? 0) / 12) * Math.min(1, 0.45 + amount / 2),
            ) * 12,
          );
        const trees = new InstancedMesh(shape, look, mine.length);
        mine.forEach((place, k) => {
          const size = 1.14 + 0.24 * random(k * 5 + which);
          trees.setMatrixAt(
            k,
            matrix.compose(
              new Vector3(place.x, ground(place), place.z),
              turn.setFromAxisAngle(up, random(k * 3 + which) * 6.28),
              new Vector3(size, size, size),
            ),
          );
        });
        trees.castShadow = true;
        trees.receiveShadow = true;
        trees.frustumCulled = false;
        group.add(trees);
      }
    });
  });
  return group;
}
