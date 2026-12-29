import {
  ExtrudeGeometry,
  Group,
  Mesh,
  Path,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from "three";

import { taperedTube } from "../body/tube.ts";
import { glowing, painted } from "../palette.ts";
import { buildLightTree, homeGlow } from "./light-tree.ts";
import { glassPaint } from "./glass-paint.ts";
import { wallLine } from "./roof.ts";
import type { Rooms } from "./rooms.ts";
import { archway } from "./shapes.ts";

// The front of the house, under the scoop of its shell: one wall of smooth plaster, and in it, from the west, the great oval window with
// the tree of light behind it; the round-topped front door; three ovals growing larger; and at the east end a window as tall as the wall,
// rising to a round head, with the sliding way into the office at its foot.
type Line = readonly (readonly [number, number])[];

export const oval = { at: -7.4, high: 1.76, up: 2.72, wide: 3.02 };
const small = [
  { at: 4, high: 0.92, up: 1.95, wide: 0.52 },
  { at: 5.35, high: 1.05, up: 2, wide: 0.6 },
  { at: 6.85, high: 1.22, up: 2.1, wide: 0.7 },
] as const;
const tall = { from: 8, spring: 3.4, to: 10.8, top: 5.55 };

const ovalLine = (
  at: { at: number; high: number; up: number; wide: number },
  grow = 0,
): Line =>
  Array.from({ length: 65 }, (_, k): [number, number] => {
    const a = (k / 64) * Math.PI * 2;
    return [
      at.at + Math.cos(a) * (at.wide + grow),
      at.up + Math.sin(a) * (at.high + grow),
    ];
  });

const tallLine = (): Line => {
  const middle = (tall.from + tall.to) / 2;
  const half = (tall.to - tall.from) / 2;
  return [
    [tall.from, 0.02],
    ...Array.from({ length: 33 }, (_, k): [number, number] => {
      const a = Math.PI - (k / 32) * Math.PI;
      return [
        middle + Math.cos(a) * half,
        tall.spring + Math.sin(a) * (tall.top - tall.spring),
      ];
    }),
    [tall.to, 0.02],
  ];
};

const traced = (line: Line): Shape => {
  const shape = new Shape();
  line.forEach(([x, y], k) => {
    if (k === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  return shape;
};
const hole = (line: Line): Path =>
  new Path().setFromPoints(line.map(([x, y]) => new Vector2(x, y)));
const stood = (line: Line, z: number): Vector3[] =>
  line.map(([x, y]) => new Vector3(x, y, z));

export function buildFront(rooms: Rooms): Group {
  const group = new Group();
  group.name = "front";
  const tone = rooms.tones.meadow;
  const plaster = painted(tone, {
    color: "#c9ae8c",
    side: 2,
    stuff: "plaster",
  });
  const bronze = painted(tone, { color: "#8d5230", stuff: "bronze" });
  const brass = painted(tone, { color: "#d9973f", stuff: "brass" });
  const glass = glassPaint();
  const door = archway(-0.9, 0.9, 2.9);
  const wall = traced([
    [-11.95, -0.7],
    ...wallLine().map(([x, y]): [number, number] => [
      x,
      Math.max(-0.7, y + 0.04),
    ]),
    [11.98, -0.7],
  ]);
  wall.holes.push(
    hole(door),
    hole(tallLine()),
    hole(ovalLine(oval)),
    ...small.map((one) => hole(ovalLine(one))),
  );
  const face = new Mesh(
    new ExtrudeGeometry(wall, {
      bevelEnabled: false,
      curveSegments: 24,
      depth: 0.2,
    }).translate(0, 0, -0.1),
    plaster,
  );
  face.castShadow = true;
  face.receiveShadow = true;
  group.add(face);
  const tube = (
    line: Vector3[],
    thick: number,
    stuff: typeof bronze,
    sides = 10,
  ): Mesh => {
    const made = new Mesh(
      taperedTube(line, { radius: () => thick, sides }),
      stuff,
    );
    group.add(made);
    return made;
  };
  // A window: a deep reveal of bronze, a fine line of brass within it, and the glass.
  for (const one of [oval, ...small]) {
    const big = one === oval;
    tube(stood(ovalLine(one, 0.03), -0.12), big ? 0.12 : 0.075, bronze, 12);
    tube(stood(ovalLine(one, big ? -0.09 : -0.05), -0.13), 0.022, brass, 6);
    group.add(
      new Mesh(
        new ShapeGeometry(traced(ovalLine(one)), 32).translate(0, 0, -0.04),
        glass,
      ),
    );
    // Its bars, bowed like the veins of a leaf.
    const bars = big ? [-0.66, -0.24, 0.24, 0.66] : [0];
    for (const across of bars) {
      const tallness = Math.sqrt(1 - across * across) * one.high;
      tube(
        Array.from({ length: 13 }, (_, k) => {
          const t = (k / 12) * 2 - 1;
          return new Vector3(
            one.at + across * one.wide * (1 + 0.07 * (1 - t * t)),
            one.up + t * tallness,
            -0.05,
          );
        }),
        big ? 0.032 : 0.02,
        bronze,
        8,
      );
    }
    for (const up of big ? [-0.3, 0.42] : [0.1]) {
      const reach = Math.sqrt(1 - up * up) * one.wide;
      tube(
        Array.from({ length: 13 }, (_, k) => {
          const t = (k / 12) * 2 - 1;
          return new Vector3(
            one.at + t * reach,
            one.up + (up + 0.06 * (1 - t * t)) * one.high,
            -0.05,
          );
        }),
        big ? 0.032 : 0.02,
        bronze,
        8,
      );
    }
  }
  // The tall window: its pane (cut out where the way in slides), its frame, and bars that carry the lines of the way on up.
  const pane = traced(tallLine());
  pane.holes.push(hole(archway(-1, 1, 3.3).map(([x, y]) => [x + 9.4, y])));
  group.add(
    new Mesh(new ShapeGeometry(pane, 32).translate(0, 0, -0.04), glass),
  );
  tube(stood(tallLine(), -0.12), 0.11, bronze, 12);
  tube(
    stood(
      tallLine().map(([x, y]): [number, number] => [
        9.4 + (x - 9.4) * 0.94,
        Math.min(y, tall.top - 0.08),
      ]),
      -0.13,
    ),
    0.02,
    brass,
    6,
  );
  for (const s of [-1, 1])
    tube(
      Array.from({ length: 9 }, (_, k) => {
        const t = k / 8;
        return new Vector3(9.4 + s * (0.42 + 0.35 * t), 3.25 + t * 1.95, -0.05);
      }),
      0.03,
      bronze,
      8,
    );
  tube(
    Array.from({ length: 13 }, (_, k) => {
      const t = (k / 12) * 2 - 1;
      return new Vector3(9.4 + t * 1.32, 4.0 + 0.22 * (1 - t * t), -0.05);
    }),
    0.03,
    bronze,
    8,
  );
  // Round the door: bronze, and a line of light.
  tube(stood(door, -0.12), 0.1, bronze, 12);
  tube(
    stood(archway(-1.06, 1.06, 3.06), -0.115),
    0.016,
    glowing("#ffb04e", 2),
    6,
  );
  group.add(buildLightTree(oval), ...small.map((one) => homeGlow(one, 0.5)));
  return group;
}
