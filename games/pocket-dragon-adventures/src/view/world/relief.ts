import { BufferGeometry, Float32BufferAttribute } from "three";

import { puddles } from "../../ground.ts";
import type { Box } from "../../rules/geometry.ts";
import { cracks, runHalf, runMiddle } from "../../rules/level.ts";
import { smooth } from "../paint.ts";
import { heightOn, spans } from "./stone.ts";

// The ground's own lie: the floors of the Depths heave a few centimetres, and the rocks half buried in the dirt stand up out of it where
// their picture shows them; the Fire Run's floor is rougher still, and the ground dips under every puddle and
// round every molten crack. Only seen (the run's floor is
// flat): the dragon, pebbles and rocks stand on it.
const metres = (mm: number): number => mm / 1000;
// Clear over the highest of it: where flat marks on the floor (warnings, shadows, rings) are drawn, so no rock hides them.
export const overGround = 0.13;

// How high the ground is at a point (metres), never below zero so it never opens a gap under a wall.
export function heightAt(x: number, z: number): number {
  // The sky garden and Defu's Lair, far from here, lie flat.
  if (Math.abs(z) > 100) return 0;
  const swell =
    0.5 +
    0.5 *
      Math.sin(x * 0.9 + Math.sin(z * 0.37) * 2) *
      Math.sin(z * 1.1 - x * 0.31);
  const rough = x < -6.5 && x > -62 && z < -38.4 && z > -41.6 ? 1.35 : 1;
  const rock = 0.006 + heightOn("floor", x / spans.floor, z / spans.floor);
  let high = 0.026 * swell + rock * rough;
  for (const puddle of puddles) {
    const off = Math.hypot(x - metres(puddle.x), z - metres(puddle.z));
    const reach = metres(puddle.r);
    if (off < reach * 1.25)
      high *= 0.3 + 0.7 * smooth(reach * 0.45, reach * 1.25, off);
  }
  // The molten cracks lie in troughs of their own, a lip of broken rock along each side.
  if (Math.abs(z - metres(runMiddle)) < metres(runHalf) + 0.3)
    for (const [from, to] of cracks) {
      const edge = 0.1 * Math.sin(z * 5.1 + from) + 0.05 * Math.sin(z * 13.7);
      const inside = Math.min(x - metres(from), metres(to) - x) + edge;
      if (inside < -0.35) continue;
      const lip = 0.06 * Math.max(0, 1 - Math.abs(inside + 0.08) / 0.2);
      high = (high + lip) * (1 - smooth(-0.04, 0.12, inside));
    }
  return Math.max(0, high);
}

// A floor for a room: a grid of quads lifted to the ground's lie, its points on the same grid in every room so that where two rooms'
// floors overlap they are one.
export function reliefFloor(
  box: Box,
  lift: number,
  step: number,
): BufferGeometry {
  const cuts = (from: number, to: number): number[] => {
    const found = [from];
    for (let k = Math.floor(from / step) + 1; k * step < to - 1e-6; k += 1)
      found.push(k * step);
    return [...found, to];
  };
  const xs = cuts(metres(box.x0), metres(box.x1));
  const zs = cuts(metres(box.z0), metres(box.z1));
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const z of zs)
    for (const x of xs) {
      positions.push(x, heightAt(x, z) + lift, z);
      uvs.push(x / spans.floor, z / spans.floor);
    }
  const index: number[] = [];
  const row = xs.length;
  for (let j = 0; j + 1 < zs.length; j += 1)
    for (let i = 0; i + 1 < row; i += 1) {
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
