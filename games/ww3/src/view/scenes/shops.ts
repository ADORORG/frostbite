import { Mesh, type MeshStandardMaterial } from "three";

import { homes } from "../../rules/fighter-types.ts";
import { shop } from "../../world/front-solids.ts";
import { pier } from "../../world/land.ts";
import { pick } from "../../world/pick.ts";
import {
  aroundCourt,
  avenueHalf,
  court,
  courts,
  frontAngle,
  frontOf,
  fronts,
  gateAlong,
  gymSigns,
} from "../../world/town-map.ts";
import { createWalls, type StyleName } from "./walls.ts";

// The town's shops and gyms round their courts, whole buildings with a shop front on the street, rooms over it and a roof; the tower in
// the middle of the plaza; and the planks of the pier. One drawing, in the city's own paint (`facade.ts`).

const storeLooks: readonly (readonly [StyleName, string, number])[] = [
  ["house", "#e8b878", 8.2],
  ["strip", "#5a2a8a", 9.4],
  ["glass", "#c88aa8", 11],
  ["brick", "#9a4a3a", 8.6],
  ["brick", "#b08a5a", 12.4],
];
const gymLooks: readonly (readonly [StyleName, string, number])[] = [
  ["works", "#6a5048", 8.4],
  ["house", "#c86a4a", 8],
  ["glass", "#5a7a8a", 14],
  ["strip", "#8a2a6a", 8],
];

export function createShops(paint: MeshStandardMaterial): Mesh {
  const walls = createWalls();
  fronts.forEach((front, at) => {
    if (front.kind !== "store" && front.kind !== "gym") return;
    // The Dance Studio has a front of its own, all glass.
    if (front.kind === "gym" && front.which === gymSigns.length - 1) return;
    const [style, colour, high] = pick(
      front.kind === "store" ? storeLooks : gymLooks,
      front.which,
    );
    const angle = frontAngle(at);
    const [x, z] = aroundCourt(front.court, angle, court.face);
    const stand = {
      turn: Math.atan2(-Math.cos(angle), -Math.sin(angle)),
      x,
      z,
    };
    const { back, deep, wide } = shop;
    const middle = -back - deep / 2;
    const own = 0.13 + (at % 7) * 0.12;
    walls.block(stand, [wide, 4.2, deep], "shop", colour, own, 0, [0, middle]);
    walls.block(
      stand,
      [wide, high - 4.2, deep - 0.5],
      style,
      colour,
      own,
      4.2,
      [0, middle - 0.25],
    );
    walls.block(
      stand,
      [wide + 0.4, 0.4, deep + 0.3],
      "plain",
      colour,
      own,
      high - 0.15,
      [0, middle - 0.15],
    );
    walls.block(stand, [wide + 0.2, 0.22, 0.3], "plain", "#d8d0c0", own, 4.1, [
      0,
      -back + 0.1,
    ]);
    walls.block(stand, [1.4, 1, 1.6], "plain", "#8a8a92", own, high, [
      1.6,
      middle,
    ]);
    walls.drum(stand, 0.28, 0.5, "#6a6a74", high, [-2, middle + 1], 10);
  });
  // The Exchange Tower, round and all of glass.
  const exchange = frontOf("home", homes.indexOf("exchange"));
  const row = pick(fronts, exchange);
  const way = frontAngle(exchange);
  const [ex, ez] = aroundCourt(row.court, way, court.face + 4.2);
  const tower = {
    turn: Math.atan2(-Math.cos(way), -Math.sin(way)),
    x: ex,
    z: ez,
  };
  walls.round(tower, 3.45, 28, "glass", "#4a7ab8", 0.71);
  walls.drum(tower, 3.7, 0.5, "#1c2a44", 28, [0, 0], 32);
  // The tower on the plaza, under the penthouse.
  const middle = { turn: 0, x: 0, z: 0 };
  walls.round(middle, 3.02, 21.9, "glass", "#6a58a8", 0.42);
  walls.drum(middle, 3.5, 0.3, "#3a3058", 4.1, [0, 0], 32);
  walls.drum(middle, 3.3, 0.4, "#3a3058", 20.9, [0, 0], 32);
  // A gate over each avenue, where it comes to its court: two posts and a beam for the district's name.
  for (const one of courts) {
    const stand = {
      turn: Math.atan2(-Math.cos(one.angle), -Math.sin(one.angle)),
      x: Math.cos(one.angle) * gateAlong,
      z: Math.sin(one.angle) * gateAlong,
    };
    const off = avenueHalf + 0.55;
    for (const side of [-off, off]) {
      walls.drum(stand, 0.2, 5.6, "#2c2f38", 0, [side, 0], 10);
      walls.drum(stand, 0.32, 0.5, "#b08a4a", 0, [side, 0], 10);
      walls.drum(stand, 0.26, 0.42, "#ffd9a0", 5.6, [side, 0], 10, 1);
    }
    walls.block(stand, [off * 2, 0.95, 0.3], "plain", "#1c1428", 0.5, 4.75);
    for (const high of [4.68, 5.66])
      walls.block(
        stand,
        [off * 2 + 0.3, 0.1, 0.4],
        "plain",
        "#b08a4a",
        0.5,
        high,
      );
  }
  // The pier: planks across two beams, on posts, with a lamp's worth of rail at the end.
  const long = pier.to - pier.from;
  const planks = {
    turn: Math.PI / 2 - pier.angle,
    x: Math.cos(pier.angle) * (pier.from + long / 2),
    y: 0,
    z: Math.sin(pier.angle) * (pier.from + long / 2),
  };
  for (let k = 0; k < Math.floor(long / 0.42); k += 1)
    walls.block(
      planks,
      [pier.half * 2, 0.09, 0.38],
      "plain",
      k % 3 === 0 ? "#8a6a4a" : k % 3 === 1 ? "#9a7a56" : "#7a5e42",
      0.5,
      pier.high - 0.09,
      [0, -long / 2 + 0.21 + k * 0.42],
    );
  for (let k = 0; k <= 10; k += 1)
    for (const side of [-1, 1])
      walls.drum(
        planks,
        0.13,
        4.1,
        "#5a4432",
        -3,
        [side * (pier.half - 0.05), -long / 2 + 0.3 + (k * (long - 0.6)) / 10],
        8,
      );
  const mesh = new Mesh(walls.made(), paint);
  mesh.name = "shops";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
