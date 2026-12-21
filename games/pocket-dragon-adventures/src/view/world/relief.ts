import { BufferGeometry, Float32BufferAttribute } from "three";

import type { Box } from "../../rules/geometry.ts";

// The ground's own lie: the floors of the Depths are not flat but heave a few centimetres, flagstone by flagstone, the way old floors
// settle; and the Fire Run's floor is rougher still. Only seen (the run's floor is flat): the dragon, pebbles and rocks stand on it.
const metres = (mm: number): number => mm / 1000;

// How high the ground is at a point (metres), never below zero so it never opens a gap under a wall.
export function heightAt(x: number, z: number): number {
  const swell =
    0.5 +
    0.5 *
      Math.sin(x * 0.9 + Math.sin(z * 0.37) * 2) *
      Math.sin(z * 1.1 - x * 0.31);
  const stones =
    0.5 + 0.5 * Math.sin(x * 3.3 + z * 1.7) * Math.cos(z * 2.9 - x * 0.8);
  const rough = x < -6.5 && x > -62 && z < -38.4 && z > -41.6 ? 1.6 : 1;
  return (0.028 * swell + 0.014 * stones) * rough;
}

// A floor for a room: a grid of quads every half metre, lifted to the ground's lie, its texture laid as the halls' flat floors were.
export function reliefFloor(
  box: Box,
  lift: number,
  tile: number,
): BufferGeometry {
  const x0 = metres(box.x0);
  const z0 = metres(box.z0);
  const x1 = metres(box.x1);
  const z1 = metres(box.z1);
  const across = Math.max(1, Math.ceil((x1 - x0) / 0.5));
  const deep = Math.max(1, Math.ceil((z1 - z0) / 0.5));
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let j = 0; j <= deep; j += 1)
    for (let i = 0; i <= across; i += 1) {
      const x = x0 + ((x1 - x0) * i) / across;
      const z = z0 + ((z1 - z0) * j) / deep;
      positions.push(x, heightAt(x, z) + lift, z);
      uvs.push(x / tile, z / tile);
    }
  const index: number[] = [];
  const row = across + 1;
  for (let j = 0; j < deep; j += 1)
    for (let i = 0; i < across; i += 1) {
      const a = j * row + i;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
