import {
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
} from "three";

import { readModels } from "../treasures/load.ts";
import { dressed } from "../treasures/looks.ts";
import { bakedLook, type Pictures } from "./baked.ts";
import tiles from "./data/works.json" with { type: "json" };
import yard from "./data/yard.json" with { type: "json" };

// What Defu's works are made of. Surfaces that repeat, each made from one map of its heights, so its rust, its dirt and its bumps agree: the
// Lair's bolted walls and tread-plate decks, the iron scales on its outside, the black crust over the acid, basalt, and the painted
// plates of her rocket. And its machines, modelled in Blender: the rocket's engine and fins, the fuel tanks, the clamps, the coils and the
// gantry.
type Surface = keyof typeof tiles;
// How many metres one picture covers, across and up.
export const surfaceSpan: Readonly<Record<Surface, readonly [number, number]>> =
  {
    basalt: [3, 3],
    decks: [4, 4],
    ground: [6, 6],
    nose: [3.6, 5.2],
    scales: [4, 4],
    tank: [4.24, 7.29],
    walls: [4, 4],
  };

export function surfaced(
  name: Surface,
  more: MeshStandardMaterialParameters = {},
  glow = "",
  declared = "",
): MeshStandardMaterial {
  const look = bakedLook(tiles[name], more, true);
  return glow === "" ? look : dressed(look, glow, {}, declared);
}

type Machine = keyof typeof yard;
const looks = new Map<Machine, MeshStandardMaterial>();
export function machineLook(name: Machine): MeshStandardMaterial {
  const known = looks.get(name);
  if (known !== undefined) return known;
  const pictures: Pictures = yard[name];
  const look = bakedLook(pictures, { envMapIntensity: 1.9 });
  if (name === "tank") look.emissive = new Color("#ff7a1c");
  looks.set(name, look);
  return look;
}

const shapes = new Map<Machine, Promise<BufferGeometry | null>>();
export function machineShape(name: Machine): Promise<BufferGeometry | null> {
  const known = shapes.get(name);
  if (known !== undefined) return known;
  const read = readModels(yard[name].model, () => null).then((models) => {
    const [model] = [...models.values()];
    const [mesh] = model?.children ?? [];
    return mesh instanceof Mesh ? mesh.geometry : null;
  });
  shapes.set(name, read);
  return read;
}

// Gives a flat shape its picture by where each point is, metres, seen from above.
export function laidFlat(shape: BufferGeometry, name: Surface): BufferGeometry {
  const at = shape.getAttribute("position");
  const [wide, long] = surfaceSpan[name];
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 1)
    uv.set([at.getX(i) / wide, at.getZ(i) / long], i * 2);
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return shape;
}

// Begins to read all of it, while there is time.
export function warmWorks(): void {
  for (const pictures of [...Object.values(tiles), ...Object.values(yard)])
    bakedLook(pictures, {}, true);
  for (const name of [
    "engine",
    "fin",
    "tank",
    "clamp",
    "coil",
    "gantry",
  ] as const) {
    machineLook(name);
    void machineShape(name);
  }
}
