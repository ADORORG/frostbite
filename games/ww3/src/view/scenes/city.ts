import { Mesh, type MeshStandardMaterial } from "three";

import { type Building, buildings } from "../../world/city.ts";
import { heightAt } from "../../world/land.ts";
import { scatter } from "../../world/scatter.ts";
import { facadePaint } from "./facade.ts";
import { createWalls, type Stand, type Walls } from "./walls.ts";

// The city's buildings, whole on every side (`world/city.ts` says where): towers that step in as they rise, brick blocks with a cornice
// and a water tank, the Strip's bands of light and tall signs, clapboard houses and barns under pitched roofs, and works with their
// stacks. All of them are one drawing.

const tints: Readonly<Record<Building["style"], readonly string[]>> = {
  barn: ["#8a2f22", "#7a3a24", "#93402c"],
  brick: ["#8a4a38", "#7a5344", "#9a6a4c", "#6a4650", "#a07a5a"],
  glass: ["#5a7a9a", "#6a6a9a", "#4a8a8a", "#8a7a9a"],
  house: ["#e8c0a8", "#a8d0c8", "#f0dca0", "#c8b8e0", "#e8a0a0"],
  strip: ["#4a2a6a", "#6a2a4a", "#2a3a6a", "#5a3a2a"],
  works: ["#5a4a44", "#4a5458", "#6a5a4a"],
};
const pickOf = (list: readonly string[], n: number): string =>
  list[Math.floor(n * list.length) % list.length] ?? "#8a8a8a";

function raise(walls: Walls, one: Building, n: number): void {
  const { d, h, own, style, w } = one;
  const at: Stand = {
    turn: one.turn,
    x: one.x,
    y: Math.min(0, heightAt(one.x, one.z)) - 0.05,
    z: one.z,
  };
  const colour = pickOf(tints[style], scatter(n, 51));
  const other = scatter(n, 52);
  if (style === "house" || style === "barn") {
    walls.block(at, [w, h - 1.4, d], style, colour, own);
    const roof =
      style === "barn"
        ? "#4a4440"
        : pickOf(["#7a4a3a", "#4a5a6a", "#6a4a5a"], other);
    walls.roof(at, [w, style === "barn" ? 3 : 2.3, d], roof, h - 1.4, 0.45);
    if (style === "house")
      walls.block(at, [0.7, 2, 0.7], "plain", "#8a5a48", own, h - 0.6, [
        w * 0.25,
        -d * 0.15,
      ]);
    return;
  }
  if (style === "glass" && h > 22) {
    // Two steps in on the way up, and a mast with a light on top.
    const first = h * (0.45 + other * 0.2);
    walls.block(at, [w, first, d], style, colour, own);
    walls.block(
      at,
      [w * 0.8, h * 0.82 - first, d * 0.8],
      style,
      colour,
      own,
      first,
    );
    walls.block(
      at,
      [w * 0.55, h * 0.18, d * 0.55],
      style,
      colour,
      own,
      h * 0.82,
    );
    walls.drum(at, 0.09, 5, "#9a9aa8", h, [0, 0], 6);
    walls.drum(at, 0.22, 0.4, "#ff4a3a", h + 5, [0, 0], 8, 1);
    return;
  }
  walls.block(at, [w, h, d], style, colour, own);
  // A parapet round the roof, and what stands on it.
  walls.block(at, [w + 0.35, 0.5, d + 0.35], "plain", colour, own, h - 0.25);
  if (style === "works") {
    for (const side of other > 0.4 ? [-1, 1] : [1]) {
      const x = side * w * 0.28;
      walls.drum(at, 0.55, 6 + other * 5, "#6a4a40", h, [x, -d * 0.2], 12);
      walls.drum(
        at,
        0.62,
        0.5,
        "#c04a30",
        h + 5 + other * 5,
        [x, -d * 0.2],
        12,
      );
    }
    return;
  }
  if (style === "brick") {
    const [x, z] = [w * (other - 0.5) * 0.4, -d * 0.15];
    walls.drum(at, 1.1, 1.9, "#6a4a34", h + 1.5, [x, z], 14);
    walls.drum(at, 1.2, 0.25, "#4a3428", h + 3.4, [x, z], 14);
    for (const [px, pz] of [
      [-0.7, -0.7],
      [0.7, -0.7],
      [-0.7, 0.7],
      [0.7, 0.7],
    ] as const)
      walls.drum(at, 0.07, 1.5, "#3a3a40", h, [x + px, z + pz], 5);
  } else {
    walls.block(at, [w * 0.3, 1.5, d * 0.3], "plain", "#8a8a92", own, h, [
      w * 0.18,
      -d * 0.12,
    ]);
    walls.block(at, [w * 0.16, 1, d * 0.2], "plain", "#6a6a74", own, h, [
      -w * 0.22,
      d * 0.1,
    ]);
  }
  if (style === "strip") {
    // A tall sign up its front corner, lit from inside.
    const hue = own > 0.5 ? "#29d8e0" : "#ff3f8a";
    walls.block(
      at,
      [0.35, Math.min(h * 0.62, 9), 1.5],
      "plain",
      "#1a1220",
      own,
      4.6,
      [w / 2 - 0.4, d / 2 + 0.85],
    );
    for (let k = 0; k < 4; k += 1)
      walls.drum(
        at,
        0.42,
        0.5,
        k % 2 === 0 ? hue : "#f2c74a",
        5.2 + k * Math.min(h * 0.14, 2),
        [w / 2 - 0.12, d / 2 + 0.85],
        4,
        1,
      );
  }
}

export function createCity(): {
  readonly mesh: Mesh;
  readonly paint: MeshStandardMaterial;
} {
  const walls = createWalls();
  buildings.forEach((one, n) => {
    raise(walls, one, n);
  });
  const paint = facadePaint();
  const mesh = new Mesh(walls.made(), paint);
  mesh.name = "city";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, paint };
}
