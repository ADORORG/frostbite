import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
} from "three";

import type { Box } from "../../rules/geometry.ts";
import { runHalf, runMiddle } from "../../rules/level.ts";
import { boulders } from "../../rules/scenery.ts";
import { rockShape } from "../fx/rocks.ts";
import { noise, smooth } from "../paint.ts";
import { faced } from "./faced.ts";
import { solid } from "./kit.ts";
import { heightAt } from "./relief.ts";
import { spans, surfacing } from "./stone.ts";

// The savanna's land: red earth, stony and cracked, rolling away; the broken cliff the Fire Run comes out of, its beds of rock showing;
// and red boulders at its foot (what grows on it is `acacias.ts`). All of it is the Depths' own rock and dirt, burnt red by the sun.
const metres = (mm: number): number => mm / 1000;
const random = (n: number): number => {
  const s = Math.sin(n * 91.3 + 17.7) * 43758.5453;
  return s - Math.floor(s);
};

// How high the tunnel's mouth is in the cliff.
const mouthHigh = 4.35;

export const redRock = (): MeshStandardMaterial =>
  new MeshStandardMaterial({ ...surfacing("rock"), color: "#ff9a6e" });

// The ground: as fine as the halls' where the dragon walks, coarse beyond, rising into low swells.
export function savannaGround(area: Box, detail: number): Mesh {
  const x0 = metres(area.x0);
  const x1 = metres(area.x1) + 0.4;
  const z0 = metres(area.z0);
  const z1 = metres(area.z1);
  const cuts = (from: number, to: number, reach: number): number[] => {
    const step = detail >= 2 ? 0.3 : detail >= 1 ? 0.45 : 0.7;
    const found: number[] = [];
    for (let k = 14; k >= 1; k -= 1) found.push(from - reach * (k / 14) ** 2);
    const count = Math.round((to - from) / step);
    for (let k = 0; k <= count; k += 1)
      found.push(from + ((to - from) * k) / count);
    for (let k = 1; k <= 14; k += 1) found.push(to + reach * (k / 14) ** 2);
    return found;
  };
  const xs = cuts(x0, x1, 75).filter((x) => x <= x1 + 8);
  const zs = cuts(z0, z1, 75);
  const positions: number[] = [];
  const uvs: number[] = [];
  const colours: number[] = [];
  for (const z of zs)
    for (const x of xs) {
      const off = Math.hypot(
        Math.max(x0 - x, 0, x - x1),
        Math.max(z0 - z, 0, z - z1),
      );
      const swell =
        smooth(1, 22, off) * (2.2 * noise(x * 0.07, z * 0.07, 4) - 0.35);
      positions.push(x, off > 0 ? heightAt(x, z) + swell : heightAt(x, z), z);
      uvs.push(x / spans.floor, z / spans.floor);
      const broad = 0.72 + 0.6 * noise(x * 0.16, z * 0.16, 9);
      const dust = smooth(0.45, 0.75, noise(x * 0.09 + 5, z * 0.13, 3));
      colours.push(
        broad * (1.5 + 0.35 * dust),
        broad * (0.78 + 0.35 * dust),
        broad * (0.52 + 0.28 * dust),
      );
    }
  const index: number[] = [];
  const row = xs.length;
  for (let j = 0; j + 1 < zs.length; j += 1)
    for (let i = 0; i + 1 < row; i += 1) {
      const a = j * row + i;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(positions, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  shape.setAttribute("color", new Float32BufferAttribute(colours, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  const ground = new Mesh(
    shape,
    new MeshStandardMaterial({ ...surfacing("floor"), vertexColors: true }),
  );
  ground.receiveShadow = true;
  return ground;
}

// The cliff: one broken face of rock standing across the savanna, ledged where its harder beds stick out, with the tunnel's mouth in it. Far
// off to either side it swings away, comes down in broken shoulders and goes into the ground, so it has no end to be seen.
export function cliffFace(area: Box, rock: MeshStandardMaterial): Mesh {
  const face = metres(area.x1) - 0.35;
  const middle = metres(runMiddle);
  const half = metres(runHalf);
  const from = metres(area.z0) - 14;
  const to = metres(area.z1) + 14;
  const step = 0.42;
  const near = Math.round((to - from) / step);
  // How far along each column stands: evenly before the dragon, wider and wider beyond.
  const far = Array.from(
    { length: 18 },
    (_, k) => 0.5 * (k + 1) + 0.155 * (k + 1) ** 2,
  );
  const columns = [
    ...far.map((d) => from - d).reverse(),
    ...Array.from(
      { length: near + 1 },
      (_, i) => from + ((to - from) * i) / near,
    ),
    ...far.map((d) => to + d),
  ];
  const wide = columns.length - 1;
  const tall = 30;
  const positions: number[] = [];
  for (let j = 0; j <= tall; j += 1)
    for (let i = 0; i <= wide; i += 1) {
      let z = columns[i] ?? 0;
      const beyond = Math.max(0, from - z, z - to);
      const falls = smooth(2, 54, beyond);
      let y = -0.3 + j * step;
      // The points nearest the mouth are drawn onto its edge.
      const beside = Math.abs(z - middle) - half;
      if (y < mouthHigh + step / 2 && Math.abs(beside) < step / 2)
        z = middle + Math.sign(z - middle) * half;
      if (
        Math.abs(z - middle) < half + step / 2 &&
        Math.abs(y - mouthHigh) < step / 2
      )
        y = mouthHigh;
      const clear = smooth(
        0,
        1.6,
        Math.hypot(Math.max(0, beside), Math.max(0, y - mouthHigh)),
      );
      const top =
        (9.5 + 3 * noise(z * 0.22, 3, 1)) * (1 - falls) -
        2.4 * falls +
        3.4 * falls * (1 - falls) * noise(z * 0.11, 9, 2) -
        y;
      const bed = y * 0.9 + 0.8 * noise(z * 0.2, y * 0.2, 5);
      const ledge = smooth(0.15, 0.5, bed - Math.floor(bed)) * 0.55;
      const buttress = 2.1 * noise(z * 0.23, y * 0.06, 7) - 0.5;
      const crag = 0.9 * noise(z * 0.9, y * 0.7, 11) - 0.45;
      const out = (ledge + buttress + crag - y * 0.13) * clear;
      positions.push(
        face -
          Math.max(-0.4 * (1 - clear), out) +
          (top < 0 ? -top * 1.6 : 0) +
          0.011 * beyond * beyond,
        Math.min(y, y + Math.min(0, top) * 0.55),
        z,
      );
    }
  const index: number[] = [];
  const row = wide + 1;
  const inMouth = (k: number): boolean =>
    Math.abs((positions[k * 3 + 2] ?? 0) - middle) <= half + 1e-6 &&
    (positions[k * 3 + 1] ?? 0) <= mouthHigh + 1e-6;
  for (let j = 0; j < tall; j += 1)
    for (let i = 0; i < wide; i += 1) {
      const a = j * row + i;
      const quad = [a, a + 1, a + row, a + row + 1];
      if (quad.every(inMouth)) continue;
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(positions, 3));
  shape.setIndex(index);
  const split = faced(shape);
  split.computeVertexNormals();
  const cliff = new Mesh(split, rock);
  cliff.receiveShadow = true;
  cliff.castShadow = true;
  return cliff;
}

// What lines the tunnel's mouth: the same red rock, from the cliff's edge back in along the tunnel's own walls and roof, rough, and thicker
// than the walls are, so there is nothing to see between the two but stone.
export function mouthLining(area: Box, rock: MeshStandardMaterial): Mesh {
  const face = metres(area.x1) - 0.35;
  const middle = metres(runMiddle);
  const half = metres(runHalf);
  // Round the mouth from the foot of one side, over, to the foot of the other; each ring of it further in.
  const [side, over] = [11, 9];
  const ring: { readonly y: number; readonly z: number; edge: number }[] = [];
  for (let k = 0; k <= side; k += 1)
    ring.push({ edge: 0, y: -0.3 + ((mouthHigh + 0.3) * k) / side, z: -half });
  for (let k = 1; k < over; k += 1)
    ring.push({ edge: 1, y: mouthHigh, z: -half + (2 * half * k) / over });
  for (let k = side; k >= 0; k -= 1)
    ring.push({ edge: 2, y: -0.3 + ((mouthHigh + 0.3) * k) / side, z: half });
  // How far in each ring is, and how far it stands out past the tunnel's own walls (behind them at last).
  const steps = [
    [-0.16, 0.3],
    [0.1, 0.02],
    [0.5, 0.1],
    [0.95, 0.03],
    [1.4, 0.12],
    [1.9, -0.05],
    [2.6, -0.3],
  ] as const;
  const positions: number[] = [];
  steps.forEach(([deep, inward], j) => {
    for (const { edge, y, z } of ring) {
      const rough =
        j === 0 ? 0 : 0.16 * noise(z * 1.9 + deep * 2.3, y * 1.7 + j, 13);
      const by = j === 0 ? -inward : inward > 0 ? inward * 0.5 + rough : inward;
      positions.push(
        face + deep,
        edge === 1 ? y - by : Math.min(y, mouthHigh - by),
        middle + (edge === 1 ? z * (1 - by / half) : z - Math.sign(z) * by),
      );
    }
  });
  const index: number[] = [];
  const row = ring.length;
  for (let j = 0; j + 1 < steps.length; j += 1)
    for (let i = 0; i + 1 < row; i += 1) {
      const a = j * row + i;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(positions, 3));
  shape.setIndex(index);
  const split = faced(shape);
  split.computeVertexNormals();
  const lining = new Mesh(split, rock);
  lining.receiveShadow = true;
  lining.castShadow = true;
  return lining;
}

export function redBoulders(area: Box, rock: MeshStandardMaterial): Mesh {
  const foot = metres(area.x1) - 1.8;
  const big = boulders.map(({ at, half }, i) =>
    rockShape(metres(half) * 1.12, i + 2, 1, 2)
      .rotateY(random(i * 7) * 6)
      .translate(metres(at.x), metres(half) * 0.4, metres(at.z)),
  );
  // Stones no higher than a paw, that nobody minds walking over.
  const small = Array.from({ length: 22 }, (_, i) => {
    const size = 0.1 + random(i + 40) * 0.16;
    const z =
      metres(runMiddle) +
      (i % 2 === 0 ? -1 : 1) * (metres(runHalf) + 0.8 + random(i * 3) * 8);
    return rockShape(size, i + 12, 1, 1)
      .rotateY(random(i * 7) * 6)
      .translate(foot - random(i * 5) * 5, size * 0.2, z);
  });
  return solid([...big, ...small], rock);
}
