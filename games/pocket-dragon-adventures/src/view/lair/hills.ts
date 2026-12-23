import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3 } from "three";

import { noise, smooth } from "../paint.ts";
import { faced } from "../world/faced.ts";
import { surfaced } from "../world/works.ts";

// The country round Defu's Lair: black hills all the way round the crusted ground, their feet in it and their ridges against the night, so
// the ground runs up into something wherever anybody looks and never comes to an edge.
export function blackHills(
  middle: Vector3,
  half: { readonly x: number; readonly z: number },
): Mesh {
  const [round, rows] = [132, 7];
  const at: number[] = [];
  for (let j = 0; j <= rows; j += 1) {
    const t = j / rows;
    for (let k = 0; k < round; k += 1) {
      const a = (k / round) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      // Out along the edge of the ground, which is square.
      const edge = Math.min(half.x / Math.abs(c), half.z / Math.abs(s));
      const crag = noise(c * 7 + j * 0.9, s * 7, 21) - 0.5;
      const ridge =
        5 +
        9 * noise(c * 2.4 + 3, s * 2.4, 5) +
        5 * smooth(0.55, 0.8, noise(c * 6.1, s * 6.1 + 2, 8));
      const far = Math.min(edge, half.z * 1.25) - 7 + 26 * t + 3.4 * crag;
      at.push(
        middle.x + c * far,
        -0.6 +
          ridge * smooth(0.02, 0.78, t) * (1 - 0.35 * smooth(0.8, 1, t)) +
          2.2 * crag * smooth(0, 0.4, t),
        middle.z + s * far,
      );
    }
  }
  const index: number[] = [];
  for (let j = 0; j < rows; j += 1)
    for (let k = 0; k < round; k += 1) {
      const n = j * round + k;
      const m = j * round + ((k + 1) % round);
      index.push(n, n + round, m, m, n + round, m + round);
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setIndex(index);
  const cut = faced(shape);
  cut.computeVertexNormals();
  const hills = new Mesh(
    cut,
    surfaced("basalt", { envMapIntensity: 1.2, side: 2 }),
  );
  hills.name = "hills";
  return hills;
}
