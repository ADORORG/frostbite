import {
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
} from "three";

import baked from "./data/stone.json" with { type: "json" };

// The rock of the Forgotten Depths: walls of split stone laid rough, a floor of dirt, moss, gravel and half-buried rock, plain rock for
// boulders and carved things, and the way it all breaks. Each was painted from one height map, so its colour, its bumps and its shape
// agree: the same heights, taken down to a coarse grid, are what the walls and the ground are really bent to (`heightOn`). The pictures
// come from data and fill in once they are read.
export interface Surfacing {
  readonly map: Texture;
  readonly normalMap: Texture;
  readonly roughnessMap: Texture;
}
type Name = "wall" | "floor" | "rock";

// How many metres each picture covers.
export const spans: Readonly<Record<Name, number>> = {
  floor: 4,
  rock: 2,
  wall: 4,
};

async function fill(texture: Texture, data: string): Promise<void> {
  if (typeof Image === "undefined") return;
  const image = new Image();
  image.src = data;
  try {
    await image.decode();
  } catch {
    return;
  }
  texture.image = image;
  texture.needsUpdate = true;
}

// One picture is read and sent to the graphics once, however many things wear it.
const seen = new Map<string, Map<string, Texture>>();
export function pictured(
  data: string,
  colour: boolean,
  repeats = true,
): Texture {
  const way = `${String(colour)}${String(repeats)}`;
  const same = seen.get(way) ?? new Map<string, Texture>();
  seen.set(way, same);
  const known = same.get(data);
  if (known !== undefined) return known;
  const texture = new Texture();
  same.set(data, texture);
  texture.flipY = false;
  if (repeats) {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
  }
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  if (colour) texture.colorSpace = SRGBColorSpace;
  void fill(texture, data);
  return texture;
}

const made = new Map<Name, Surfacing>();
export function surfacing(name: Name): Surfacing {
  const known = made.get(name);
  if (known !== undefined) return known;
  const look = baked[name];
  const surface = {
    map: pictured(look.map, true),
    normalMap: pictured(look.normalMap, false),
    roughnessMap: pictured(look.roughnessMap, false),
  };
  made.set(name, surface);
  return surface;
}

let broken: Texture | null = null;
// How the rock breaks: red is how far a point is from the edge of the nearest crack (half is the edge, less is inside; `crackSpan` metres
// from black to white), green the order the cracks open in, blue where their rims have chipped away.
export const crackSpan = 0.12;
export function crackPicture(): Texture {
  broken ??= pictured(baked.cracks, false);
  return broken;
}

interface Baked {
  readonly low: number;
  readonly high: number;
  readonly size: number;
  readonly heights: string;
}
interface Shape extends Omit<Baked, "heights"> {
  readonly bytes: string;
}
export const unpacked = ({ heights, high, low, size }: Baked): Shape => ({
  bytes: atob(heights),
  high,
  low,
  size,
});
const shapes = new Map<Name, Shape>();
function shapeOf(name: Name): Shape {
  const known = shapes.get(name);
  if (known !== undefined) return known;
  const shape = unpacked(baked[name].shape);
  shapes.set(name, shape);
  return shape;
}

// How far the rock stands out (metres) at a place on its picture, which repeats.
export const heightOn = (name: Name, u: number, v: number): number =>
  heightIn(shapeOf(name), u, v);
export function heightIn(shape: Shape, u: number, v: number): number {
  const { bytes, high, low, size } = shape;
  const x = (u - Math.floor(u)) * size - 0.5;
  const y = (v - Math.floor(v)) * size - 0.5;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const read = (a: number, b: number): number =>
    bytes.charCodeAt(((b + size) % size) * size + ((a + size) % size));
  const fx = x - i;
  const fy = y - j;
  const near = read(i, j) * (1 - fx) + read(i + 1, j) * fx;
  const far = read(i, j + 1) * (1 - fx) + read(i + 1, j + 1) * fx;
  return low + ((near * (1 - fy) + far * fy) / 255) * (high - low);
}
