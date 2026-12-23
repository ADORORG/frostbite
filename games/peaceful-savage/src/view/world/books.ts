import { Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";

import { noise, painted } from "../palette.ts";
import type { Rooms } from "./rooms.ts";
import { block } from "./shapes.ts";

// The books on the office's shelves, five rows of them in leather of every colour.
const bookColours = [
  "#7a2f3a",
  "#2f5a7a",
  "#7a6a2f",
  "#3a7a4a",
  "#5a3a7a",
  "#a0602a",
];

export function books(rooms: Rooms): InstancedMesh {
  const random = noise(61);
  const shelf = new InstancedMesh(
    block(
      painted(rooms.tones.office, { color: "#ffffff", stuff: "leather" }),
      [1, 1, 1],
      [0, 0, 0],
    ).geometry,
    painted(rooms.tones.office, { color: "#ffffff", stuff: "leather" }),
    90,
  );
  const matrix = new Matrix4();
  for (let at = 0; at < 90; at += 1) {
    const row = at % 5;
    const along = Math.floor(at / 5);
    matrix.compose(
      new Vector3(6.85 + along * 0.25, 0.45 + row * 0.5, 6.58),
      new Quaternion(),
      new Vector3(0.06 + random() * 0.04, 0.32 + random() * 0.08, 0.1),
    );
    shelf.setMatrixAt(at, matrix);
    shelf.setColorAt(
      at,
      new Color(
        bookColours[Math.floor(random() * bookColours.length)] ?? "#7a2f3a",
      ),
    );
  }
  return shelf;
}
