import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  LinearFilter,
  Mesh,
  RGBAFormat,
} from "three";

import { grassy } from "../../world/greens.ts";
import { cornerAt, inlandAt, seaLevel, sheet } from "../../world/land.ts";
import { landPaint } from "./land-paint.ts";

// The island's ground as one sheet, its corners where the walker's own ground has them (`world/land.ts`), and a small picture of it for the
// sea and the grass to read: how high it is, and how thick the grass grows.

const across = sheet.across + 1;
const deep = sheet.deep + 1;

export function landPicture(): DataTexture {
  const points = new Float32Array(across * deep * 4);
  for (let row = 0; row < deep; row += 1)
    for (let col = 0; col < across; col += 1) {
      const x = sheet.x + col * sheet.step;
      const z = sheet.z + row * sheet.step;
      const high = cornerAt(col, row);
      const green =
        high > -0.12 && high < 11 && inlandAt(x, z) > 9 && grassy(x, z);
      points.set([high, green ? 1 : 0, 0, 1], (row * across + col) * 4);
    }
  const made = new DataTexture(points, across, deep, RGBAFormat, FloatType);
  made.minFilter = LinearFilter;
  made.magFilter = LinearFilter;
  made.needsUpdate = true;
  return made;
}

export function createLand(): Mesh {
  const places = new Float32Array(across * deep * 3);
  const order: number[] = [];
  for (let row = 0; row < deep; row += 1)
    for (let col = 0; col < across; col += 1) {
      const at = row * across + col;
      const high = cornerAt(col, row);
      places.set(
        [sheet.x + col * sheet.step, high, sheet.z + row * sheet.step],
        at * 3,
      );
      if (col === sheet.across || row === sheet.deep) continue;
      // Nothing is drawn of the deep sea's floor.
      const deepest = Math.max(
        high,
        cornerAt(col + 1, row),
        cornerAt(col, row + 1),
        cornerAt(col + 1, row + 1),
      );
      if (deepest < seaLevel - 1.7) continue;
      order.push(at, at + across + 1, at + 1, at, at + across, at + across + 1);
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(places, 3));
  shape.setIndex(order);
  shape.computeVertexNormals();
  const made = new Mesh(shape, landPaint());
  made.name = "land";
  made.receiveShadow = true;
  return made;
}
