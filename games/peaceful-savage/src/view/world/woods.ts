import { Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";

import { noise, painted, type Tone } from "../palette.ts";
import { groundAt } from "./ground.ts";
import { bole, clothe, type Crown, foliage, hearts } from "./plants.ts";

const woods = [
  ["#1f4f5c", "#28605a", "#1b4450"],
  ["#2f3f78", "#3c4a86", "#27356a"],
  ["#2b5f44", "#356f48", "#234f40"],
  ["#4b3672", "#5a3f80", "#3d2d62"],
];

// The wood: trees of three makes, each grown fork by fork, standing along the meadow's edges and its far side.
export function forest(tone: Tone, amount: number): Group {
  const random = noise(91);
  const group = new Group();
  const makes = [11, 23, 37].map((seed) => bole(seed, 2.5, 2));
  const stands: Matrix4[][] = makes.map(() => []);
  const crowns: Crown[] = [];
  for (let at = 0; at < 74; at += 1) {
    const side = at % 3;
    const x =
      side === 2
        ? (random() - 0.5) * 56
        : (side === 0 ? -1 : 1) * (18.4 + random() * 11);
    const z = side === 2 ? -29 - random() * 6 : 22 - random() * 50;
    const size = 1.15 + random() * 0.95;
    const make = at % makes.length;
    const turn = random() * 6.28;
    const matrix = new Matrix4().compose(
      new Vector3(x, groundAt(x, z), z),
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn),
      new Vector3(size, size * (0.9 + random() * 0.25), size),
    );
    stands[make]?.push(matrix);
    const tips = makes[make]?.tips ?? [];
    const heart = tips
      .reduce((sum, tip) => sum.add(tip), new Vector3())
      .divideScalar(Math.max(1, tips.length));
    const tints = woods[Math.floor(random() * woods.length)] ?? [];
    // One great crown, and lesser ones out at the ends of the boughs.
    crowns.push({
      at: heart.clone().applyMatrix4(matrix),
      count: Math.round(110 * amount) + 24,
      radii: new Vector3(1.55, 1.25, 1.55).multiplyScalar(size),
      size: 1.05 * size,
      tints,
    });
    for (let k = 0; k < tips.length; k += 3)
      crowns.push({
        at: (tips[k] ?? heart).clone().applyMatrix4(matrix),
        count: Math.round(34 * amount) + 5,
        radii: new Vector3(0.85, 0.7, 0.85).multiplyScalar(size),
        size: 0.85 * size,
        tints,
      });
  }
  const bark = painted(tone, { color: "#ffffff", stuff: "mahogany" });
  makes.forEach((make, k) => {
    const own = stands[k] ?? [];
    const trunks = new InstancedMesh(make.shape, bark, Math.max(1, own.length));
    own.forEach((matrix, i) => {
      trunks.setMatrixAt(i, matrix);
    });
    trunks.name = "trunks";
    group.add(trunks);
  });
  group.add(hearts(crowns, tone, 0.6), clothe(crowns, foliage(tone), 93));
  return group;
}

// The hedge round the meadow and the house, where the rules end the field and the trees begin: clipped long ago and grown out since, with
// nothing to walk between.
export function hedges(tone: Tone, amount: number): Group {
  const random = noise(87);
  const crowns: Crown[] = [];
  const stand = (x: number, z: number): void => {
    const size = 1 + random() * 0.25;
    crowns.push({
      at: new Vector3(x, groundAt(x, z) + 0.45, z),
      count: Math.round(120 * amount) + 14,
      radii: new Vector3(size * 0.98, size * (0.95 + random() * 0.35), size),
      size: 0.66,
      tints: ["#2f5a37", "#28503f", "#3a6a3a", "#2b5748"],
    });
  };
  for (let z = 19.6; z >= -27.4; z -= 1.5) {
    stand(17, z);
    stand(-17, z);
  }
  for (let x = -15.8; x <= 15.8; x += 1.5) {
    stand(x, -27.95);
    stand(x, 19.95);
  }
  const group = new Group();
  group.add(
    hearts(crowns, tone, 0.8, "#1c3a26"),
    clothe(crowns, foliage(tone), 89),
  );
  return group;
}
