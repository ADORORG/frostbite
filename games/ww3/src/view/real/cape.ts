import {
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  Vector3,
} from "three";

import type { Frame } from "../body/frame.ts";
import { at } from "../body/joints.ts";

// A cape: gathered over both shoulders from the collarbones, falling down the back to the calves in deep folds that open as they go, and
// following the back at the top and the legs at the hem.
const across = 40;
const down = 22;

export function capeOf(frame: Frame): BufferGeometry {
  const joint = (name: string): Vector3 =>
    frame.position[at(name)] ?? new Vector3();
  const [neck, shoulder, chest] = [
    joint("neck"),
    joint("shoulderL"),
    joint("chest"),
  ];
  const hem = joint("kneeL").y * 0.72;
  const places: number[] = [];
  const uv: number[] = [];
  const marks: number[] = [];
  const seam: number[] = [];
  const skin: number[] = [];
  const weight: number[] = [];
  const index: number[] = [];
  for (let row = 0; row <= down; row += 1) {
    const t = row / down;
    for (let k = 0; k <= across; k += 1) {
      const u = (k / across) * 2 - 1;
      const side = Math.abs(u);
      // The top edge lies on the shoulders: high behind the neck, out over each and a little down in front.
      const over = side ** 1.4;
      const topX =
        Math.sign(u) * (shoulder.x * 1.02) * Math.min(1, side * 1.35);
      const topY = neck.y - 0.012 - 0.055 * over;
      const topZ = neck.z - 0.085 + 0.15 * Math.max(0, side - 0.55) * 2;
      const fall = t ** 0.8;
      const fold = Math.cos(u * 15 + 0.6) * 0.03 * Math.min(1, t * 2.2);
      places.push(
        topX * (1 + 0.32 * fall) + Math.sin(u * 15 + 0.6) * 0.012 * fall,
        topY + (hem - topY) * t + (side > 0.9 ? 0.02 * t : 0),
        topZ - (0.055 + 0.13 * fall) * Math.min(1, t * 6) + fold,
      );
      uv.push((u * 0.45) / 0.09, (topY + (hem - topY) * t) / 0.09);
      marks.push(0.9 - Math.max(0, fold) * 9, 0, 0, 0);
      seam.push(0.2, 1, -1);
      const low = Math.min(1, Math.max(0, (t - 0.25) / 0.5));
      const left = Math.min(1, Math.max(0, 0.5 + u));
      skin.push(at("chest"), at("pelvis"), at("hipL"), at("hipR"));
      weight.push(
        1 - low,
        low * 0.62,
        low * 0.38 * left,
        low * 0.38 * (1 - left),
      );
      if (row < down && k < across) {
        const a = row * (across + 1) + k;
        index.push(a, a + 1, a + across + 1);
        index.push(a + 1, a + across + 2, a + across + 1);
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(places, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setAttribute("marks", new Float32BufferAttribute(marks, 4));
  shape.setAttribute("seam", new Float32BufferAttribute(seam, 3));
  shape.setAttribute("skinIndex", new Uint16BufferAttribute(skin, 4));
  shape.setAttribute("skinWeight", new Float32BufferAttribute(weight, 4));
  shape.setIndex(index);
  shape.computeVertexNormals();
  // (Behind a slight chest it would cut into the back.)
  shape.translate(0, 0, Math.min(0, chest.z));
  return shape;
}
