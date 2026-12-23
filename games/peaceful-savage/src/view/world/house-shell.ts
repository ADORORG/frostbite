import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";

import { taperedTube } from "../body/tube.ts";
import { glowing, painted } from "../palette.ts";
import {
  back,
  curlAt,
  ends,
  frontAt,
  lipLine,
  roofAt,
  scoopAt,
  type Spot,
  wallLine,
} from "./roof.ts";
import type { Rooms } from "./rooms.ts";

// The shell of the house (its shape is in roof.ts): tiles of fired bronze and plum lapping like scales, held down by ribs of brass; a
// rolled edge of bronze all round its lip with a line of light let into it; and under the lip the scoop, smooth plaster from the tiles
// to the wall, with no joint anywhere.
type Row = readonly Spot[];

// A sheet laid through rows of points, `uv` given in metres along and across it.
export function sheet(
  rows: readonly Row[],
  size: readonly [number, number] = [1, 1],
): BufferGeometry {
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const wide = rows[0]?.length ?? 0;
  const far = new Float32Array(wide);
  rows.forEach((row, i) => {
    let gone = 0;
    row.forEach((spot, k) => {
      const before = row[k - 1];
      if (before !== undefined)
        gone += Math.hypot(
          spot[0] - before[0],
          spot[1] - before[1],
          spot[2] - before[2],
        );
      const above = rows[i - 1]?.[k];
      if (above !== undefined)
        far[k] =
          (far[k] ?? 0) +
          Math.hypot(
            spot[0] - above[0],
            spot[1] - above[1],
            spot[2] - above[2],
          );
      at.push(...spot);
      uv.push(gone / size[0], (far[k] ?? 0) / size[1]);
      if (i > 0 && k > 0) {
        const n = i * wide + k;
        index.push(n - wide - 1, n - 1, n - wide, n - wide, n - 1, n);
      }
    });
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

const across = 38;
const along = 96;
const curl = 14;

// One line of the roof across the house, from its lip to its back edge, for a step along it: over the house, or down one of its ends.
function line(step: number): Row {
  const over = Math.min(1, Math.max(0, (step - curl) / along));
  const x = -ends + over * ends * 2;
  const front = frontAt(x);
  return Array.from({ length: across + 1 }, (_, k): Spot => {
    // Closer together toward the edges, where the sheet turns most.
    const v = k / across;
    const z = front + (back - front) * (v - Math.sin(v * Math.PI * 2) * 0.09);
    if (step < curl) return curlAt("west", 1 - step / curl, z);
    if (step > curl + along)
      return curlAt("east", (step - curl - along) / curl, z);
    return [x, roofAt(x, z), z];
  });
}

const spot = (at: Spot, up = 0): Vector3 =>
  new Vector3(at[0], at[1] + up, at[2]);

export function buildShell(rooms: Rooms): Group {
  const group = new Group();
  group.name = "shell";
  const tone = rooms.tones.meadow;
  const rows = Array.from({ length: along + curl * 2 + 1 }, (_, k) => line(k));
  // The tiles run up the roof from both edges, so the picture on it is counted from the lip.
  const roof = new Mesh(
    sheet(
      rows[0]?.map((_, k) => rows.map((row) => row[k] ?? [0, 0, 0])) ?? [],
      [0.44, 0.52],
    ),
    painted(tone, { color: "#ffffff", side: 2, stuff: "scales" }),
  );
  // The roof lets the moon in: it casts no shadow on the rooms under it.
  roof.castShadow = false;
  roof.receiveShadow = true;
  group.add(roof);
  const brass = painted(tone, { color: "#d9973f", stuff: "brass" });
  const bronze = painted(tone, { color: "#a4623a", stuff: "bronze" });
  // Ribs of brass over the tiles, each from the lip to the back.
  for (let k = 3; k < rows.length - 2; k += 5) {
    const rib = (rows[k] ?? []).map((at) => spot(at, 0.035));
    const made = new Mesh(
      taperedTube(rib, { radius: () => 0.036, sides: 6 }),
      brass,
    );
    group.add(made);
  }
  // The edge: a roll of bronze, and under it a line of light.
  const lip = lipLine();
  const edge = lip.map((at) => spot(at));
  group.add(
    new Mesh(taperedTube(edge, { radius: () => 0.15, sides: 12 }), bronze),
    new Mesh(
      taperedTube(
        edge.map((at) => at.clone().add(new Vector3(0, -0.12, 0.1))),
        { radius: () => 0.022, sides: 6 },
      ),
      glowing("#ffb45a", 1.5),
    ),
  );
  const rear = Array.from({ length: 41 }, (_, k) => {
    const x = -ends + (k / 40) * ends * 2;
    return new Vector3(x, roofAt(x, back), back);
  });
  group.add(
    new Mesh(taperedTube(rear, { radius: () => 0.15, sides: 10 }), bronze),
  );
  // The scoop.
  const plaster = painted(tone, {
    color: "#c9ae8c",
    side: 2,
    stuff: "plaster",
  });
  const wall = wallLine();
  const scoop = new Mesh(
    sheet(
      lip.map((at, k) =>
        Array.from({ length: 15 }, (_, q) =>
          scoopAt(at, wall[k] ?? [0, 0], q / 14),
        ),
      ),
    ),
    plaster,
  );
  scoop.receiveShadow = true;
  group.add(scoop);
  // Under the great window the shell runs on along the ground: a long low swell of plaster from the foot of the curl, dying away by the
  // porch.
  const swell = Array.from({ length: 33 }, (_, k): Row => {
    const t = k / 32;
    const x = -13.2 + t * 8.7;
    const deep = -2.15 * (1 - t) ** 0.55 * (1 - 0.25 * Math.sin(t * Math.PI));
    const high = 0.68 * (1 - t ** 2.2) + 0.02;
    return Array.from({ length: 13 }, (_, q): Spot => {
      const turn = (q / 12) * (Math.PI / 2);
      return [
        x,
        -0.6 + (high + 0.6) * Math.sin(turn) ** 0.8,
        deep * Math.cos(turn) ** 0.9 + 0.02,
      ];
    });
  });
  const low = new Mesh(sheet(swell), plaster);
  low.receiveShadow = true;
  group.add(low);
  // Behind the house, and at its west end, the wall carried up to the roof.
  const gable = new Shape();
  gable.moveTo(0, 3.4);
  gable.lineTo(14, 3.4);
  for (let z = 14; z >= 0; z -= 0.25) gable.lineTo(z, roofAt(-12, z) - 0.03);
  const west = new Mesh(
    new ShapeGeometry(gable).rotateY(-Math.PI / 2).translate(-12, 0, 0),
    plaster,
  );
  const face = new Shape();
  face.moveTo(-12.1, 3.4);
  face.lineTo(12.1, 3.4);
  for (let x = 12.1; x >= -12.1; x -= 0.3) face.lineTo(x, roofAt(x, 14) - 0.03);
  const south = new Mesh(new ShapeGeometry(face).translate(0, 0, 14), plaster);
  group.add(west, south);
  return group;
}
