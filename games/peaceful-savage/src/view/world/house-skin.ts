import {
  Group,
  Mesh,
  Path,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from "three";

import { taperedTube } from "../body/tube.ts";
import { painted } from "../palette.ts";
import { greatOutline } from "./house-end.ts";
import { windows } from "./house-glass.ts";
import { doorways } from "./house-plan.ts";
import { back, curlAt, ends, frontAt, roofAt, type Spot } from "./roof.ts";
import type { Rooms } from "./rooms.ts";
import { archway } from "./shapes.ts";

// The outside of the house's back and its two ends. Each room's walls wake to colour with the room, but from the grass the house is one
// thing: one smooth coat of plaster from the ground to the roof, with every window and doorway cut through it; and the rolled edge of
// the roof carried all the way round behind.
const thick = 0.104;
const faces = [
  { at: -12 - thick, from: -0.1, side: "west", to: 14 + thick },
  { at: 12 + thick, from: -0.1, side: "east", to: 14 + thick },
  { at: 14 + thick, from: -12 - thick, side: "south", to: 12 + thick },
] as const;

export function buildSkin(rooms: Rooms): Group {
  const group = new Group();
  const coat = painted(rooms.tones.meadow, {
    color: "#c9ae8c",
    side: 2,
    stuff: "plaster",
  });
  for (const face of faces) {
    const flat = face.side === "south";
    const roof = (along: number): number =>
      flat ? roofAt(along, face.at) : roofAt(face.at, along);
    const shape = new Shape();
    shape.moveTo(face.from, -0.4);
    shape.lineTo(face.to, -0.4);
    const steps = 80;
    for (let step = steps; step >= 0; step -= 1) {
      const along = face.from + ((face.to - face.from) * step) / steps;
      shape.lineTo(along, roof(along) - 0.03);
    }
    const cut = (points: readonly (readonly [number, number])[]): void => {
      shape.holes.push(
        new Path().setFromPoints(points.map(([x, y]) => new Vector2(x, y))),
      );
    };
    for (const [side, at, up, wide, high] of windows)
      if (side === face.side)
        shape.holes.push(
          new Path().absellipse(at, up, wide, high, 0, Math.PI * 2, true, 0),
        );
    for (const door of doorways)
      if (Math.abs(door.at - face.at) < 0.2 && (door.along === "x") === flat)
        cut(archway(door.from, door.to, door.top));
    if (face.side === "east") cut(greatOutline());
    const geometry = new ShapeGeometry(shape, 24);
    if (flat) geometry.translate(0, 0, face.at);
    else geometry.rotateY(-Math.PI / 2).translate(face.at, 0, 0);
    const wall = new Mesh(geometry, coat);
    wall.receiveShadow = true;
    group.add(wall);
  }
  // The roll of bronze: down the free edge of each turned-down end, and along the back from one to the other.
  const steps = 24;
  const free = (side: "east" | "west"): Spot[] =>
    Array.from({ length: steps + 1 }, (_, k) => {
      const front = frontAt(side === "west" ? -ends : ends);
      return curlAt(side, 1, front + ((back - front) * k) / steps);
    });
  const turned = (side: "east" | "west"): Spot[] =>
    Array.from({ length: 9 }, (_, k) => curlAt(side, 1 - k / 9, back));
  const over = Array.from({ length: 41 }, (_, k): Spot => {
    const x = -ends + (k / 40) * ends * 2;
    return [x, roofAt(x, back), back];
  });
  const edge = [
    ...free("west"),
    ...turned("west").slice(1),
    ...over,
    ...turned("east").slice(1).reverse(),
    ...free("east").reverse(),
  ];
  const roll = new Mesh(
    taperedTube(
      edge.map((at) => new Vector3(...at)),
      { radius: () => 0.13, sides: 10 },
    ),
    painted(rooms.tones.meadow, { color: "#a4623a", stuff: "bronze" }),
  );
  roll.castShadow = true;
  group.add(roll);
  return group;
}
