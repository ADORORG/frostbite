import {
  CatmullRomCurve3,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";

import { storey } from "./lift.ts";
import { rowOf } from "../world/works.ts";

// What holds the rocket till it goes: two bridges of red girders running in to it high overhead from either wall, cables hanging in loops
// under them to its side; and at the end of every fin a great yellow jaw bolted to the floor.
const spot = new Vector3();
const across = new Vector3(0, 0, 1);
const up = new Vector3(0, 1, 0);

export function buildGantry(): Group {
  const group = new Group();
  group.name = "arms";
  const bays: Matrix4[] = [];
  const size = 0.74;
  const lying = new Quaternion().setFromAxisAngle(across, -Math.PI / 2);
  for (const level of [0, 1])
    for (const side of [-1, 1])
      for (let k = 0; k < 7; k += 1) {
        // Laid on their sides, end to end; those on the other side turned about.
        const turn =
          side > 0
            ? lying.clone()
            : new Quaternion().setFromAxisAngle(up, Math.PI).multiply(lying);
        bays.push(
          new Matrix4().compose(
            spot.set(side * (3.35 + k * 2.5 * size), level * storey + 7.6, 0),
            turn,
            new Vector3(size, size, size),
          ),
        );
      }
  group.add(rowOf("gantry", bays));
  const rubber = new MeshStandardMaterial({
    color: "#17141b",
    roughness: 0.6,
  });
  for (const level of [0, 1])
    for (const side of [-1, 1])
      for (let k = 0; k < 4; k += 1) {
        const y = level * storey + 6.9;
        const far = 5.4 + k * 1.7;
        const z = -0.5 + k * 0.33;
        const sag = 1.1 + 0.5 * Math.sin(k * 2.1 + side + level);
        const cable = new CatmullRomCurve3([
          new Vector3(side * far, y, z),
          new Vector3(side * (far - 0.7), y - sag, z),
          new Vector3(side * 3.4, y - sag * 0.8, z * 0.8),
          new Vector3(side * 2.55, y - 0.4 + 0.3 * k, z * 0.6),
        ]);
        const line = new Mesh(
          new TubeGeometry(cable, 26, 0.045 + 0.018 * (k % 3), 7),
          rubber,
        );
        line.castShadow = true;
        group.add(line);
      }
  group.add(
    rowOf(
      "clamp",
      Array.from({ length: 4 }, (_, k) => {
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        return new Matrix4().compose(
          new Vector3(Math.cos(a) * 5.05, 0, -Math.sin(a) * 5.05),
          new Quaternion().setFromAxisAngle(up, a),
          new Vector3(0.78, 0.78, 0.78),
        );
      }),
    ),
  );
  return group;
}
