import { Vector3 } from "three";

import { noise } from "../people/matter.ts";
import type { Root, Scalp } from "../people/hair/roots.ts";
import type { Sheet } from "./sheets.ts";
import { num } from "./num.ts";

// Where hair grows on a grown head: places scattered evenly over the skin inside the hairline (or where a beard does), each with the way the
// skin faces there; all about the joint of the head.

export interface Growing extends Root {
  // How much of a beard, and of a moustache, grows here (0 to 1).
  readonly beard: number;
  readonly tache: number;
}

export interface Skinned {
  readonly at: Float32Array;
  readonly index: Uint16Array;
  readonly sheet: Sheet;
  readonly to: Float32Array;
}

export type Where = "beard" | "scalp";

export function rootsOf(
  skin: Skinned,
  head: Vector3,
  many: number,
  where: Where,
  seed: number,
): Growing[] {
  const { at, index, sheet, to } = skin;
  const each = sheet.marks.length / sheet.count;
  const mark = (vertex: number, which: number): number =>
    num(sheet.marks, vertex * each + which) / 255;
  const deepAt = (vertex: number): number => mark(vertex, 3) * 5 - 1;
  const grows = (vertex: number): boolean =>
    where === "scalp"
      ? deepAt(vertex) > -0.05
      : Math.max(mark(vertex, 4), mark(vertex, 5)) > 0.25;
  const point = (values: Float32Array, vertex: number, into: Vector3) =>
    into.set(
      num(values, vertex * 3),
      num(values, vertex * 3 + 1),
      num(values, vertex * 3 + 2),
    );
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const faces: (readonly [number, number, number])[] = [];
  const areas: number[] = [];
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [p, q, r] = [num(index, i), num(index, i + 1), num(index, i + 2)];
    if (!grows(p) || !grows(q) || !grows(r)) continue;
    point(at, p, a);
    point(at, q, b).sub(a);
    point(at, r, c).sub(a);
    sum += b.cross(c).length();
    faces.push([p, q, r]);
    areas.push(sum);
  }
  const next = noise(seed * 7919 + 17);
  const roots: Growing[] = [];
  if (faces.length === 0) return roots;
  // Evenly: a step along all the skin there is, with a little chance in it.
  let face = 0;
  for (let k = 0; k < many; k += 1) {
    const goal = ((k + next()) / many) * sum;
    while (face < faces.length - 1 && (areas[face] ?? sum) < goal) face += 1;
    const three = faces[face];
    if (three === undefined) break;
    let [u, v] = [next(), next()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const shares = [1 - u - v, u, v];
    const mix = (values: Float32Array): Vector3 => {
      const out = new Vector3();
      three.forEach((vertex, i) => {
        out.addScaledVector(point(values, vertex, a), num(shares, i));
      });
      return out;
    };
    const say = (of: (vertex: number) => number): number =>
      three.reduce((all, vertex, i) => all + of(vertex) * num(shares, i), 0);
    roots.push({
      at: mix(at).sub(head),
      beard: say((vertex) => mark(vertex, 4)),
      deep: Math.max(0, say(deepAt)),
      out: mix(to).normalize(),
      tache: say((vertex) => mark(vertex, 5)),
    });
  }
  return roots;
}

export const scalpFrom = (
  roots: readonly Root[],
  centre: readonly number[],
  unit: number,
): Scalp => ({
  centre: new Vector3(centre[0], centre[1], centre[2]),
  roots,
  unit,
});
