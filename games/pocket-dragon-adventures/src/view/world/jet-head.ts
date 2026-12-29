import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  SphereGeometry,
} from "three";

import { bytesOf } from "../dragons/load.ts";
import carved from "./data/head.json" with { type: "json" };
import { faced } from "./faced.ts";
import { type Kit, solid } from "./kit.ts";

// The dragons' heads the Fire Run's jets come out of: carved stone, horned and heavy browed, jaws wide, each on a collar where it comes
// out of the wall. One shape, worked out as a solid and skinned, its points and faces packed small; all of them share it.
export function headShape(): BufferGeometry {
  const points = new Uint16Array(bytesOf(carved.points));
  const [x0 = 0, y0 = 0, z0 = 0] = carved.low;
  const [x1 = 1, y1 = 1, z1 = 1] = carved.high;
  const at = new Float32Array(points.length);
  points.forEach((value, i) => {
    const [low, high] = [
      [x0, x1],
      [y0, y1],
      [z0, z1],
    ][i % 3] ?? [0, 1];
    at[i] = (low ?? 0) + ((high ?? 1) - (low ?? 0)) * (value / 65_535);
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setIndex([...new Uint16Array(bytesOf(carved.faces))]);
  shape.computeVertexNormals();
  return faced(shape);
}

export function head(stone: BufferGeometry, kit: Kit): Group {
  const group = new Group();
  const skull = new Mesh(stone, kit.stone);
  skull.castShadow = true;
  skull.receiveShadow = true;
  const eyes = [-1, 1].map((side) =>
    new SphereGeometry(0.05, 10, 8).translate(side * 0.155, 0.145, 0.275),
  );
  group.add(skull, solid(eyes, kit.redRune, false));
  return group;
}
