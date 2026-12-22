import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  type Vector3,
} from "three";

import { gemLook } from "../treasures/looks.ts";

// Crystals grown out of rock: six-sided, no two sides the same, broken off to a slanting point, in clumps that lean out from one root, with
// light going about inside them.
export interface Clump {
  readonly at: Vector3;
  readonly tall: number;
  readonly lean: readonly [number, number];
}

const wild = (n: number): number => {
  const s = Math.sin(n * 71.7 + 13.1) * 43758.5453;
  return s - Math.floor(s);
};

export function crystals(
  clumps: readonly Clump[],
  colour: readonly [number, number, number],
): Mesh {
  const at: number[] = [];
  const paint: number[] = [];
  const face = (corners: readonly number[][], shade: number): void => {
    for (const corner of corners) {
      at.push(...corner);
      paint.push(...colour.map((c) => c * shade), 0.05);
    }
  };
  clumps.forEach(({ at: root, lean, tall }, c) => {
    for (let k = 0; k < 5; k += 1) {
      const n = c * 17 + k * 5;
      const high = tall * (k === 0 ? 1 : 0.32 + 0.4 * wild(n));
      const wide = high * (0.13 + 0.05 * wild(n + 1));
      const round = wild(n + 2) * 6.28;
      const out = k === 0 ? 0 : 0.26 + 0.4 * wild(n + 3);
      const [dx, dz] = [
        lean[0] + Math.cos(round) * out,
        lean[1] + Math.sin(round) * out,
      ];
      const point = (a: number, y: number, r: number): number[] => {
        const w = wide * r * (0.82 + 0.36 * wild(n + Math.round(a * 3)));
        return [
          root.x + dx * y + Math.cos(a) * w + Math.cos(round) * out * wide,
          root.y - 0.06 + y,
          root.z + dz * y + Math.sin(a) * w + Math.sin(round) * out * wide,
        ];
      };
      const tip = [
        root.x + dx * high + wide * 0.3,
        root.y - 0.06 + high,
        root.z + dz * high,
      ];
      for (let side = 0; side < 6; side += 1) {
        const [a, b] = [side, side + 1].map((s) => ((s % 6) / 6) * 6.283);
        if (a === undefined || b === undefined) continue;
        const shoulder = (s: number): number =>
          high * (0.68 + 0.14 * Math.sin(s + n));
        const [a0, b0, a1, b1] = [
          point(a, 0, 0.78),
          point(b, 0, 0.78),
          point(a, shoulder(a), 1),
          point(b, shoulder(b), 1),
        ];
        face([a0, a1, b0, b0, a1, b1], 0.75 + 0.4 * wild(n + side));
        face([a1, tip, b1], 1.15);
      }
    }
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("color", new Float32BufferAttribute(paint, 4));
  shape.computeVertexNormals();
  const mesh = new Mesh(shape, gemLook(false));
  mesh.castShadow = true;
  return mesh;
}
