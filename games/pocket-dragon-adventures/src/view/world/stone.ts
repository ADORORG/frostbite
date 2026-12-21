import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  UnsignedByteType,
} from "three";

import { hex, mix, noise, type Rgb, shade, smooth } from "../paint.ts";

// The stone of the Forgotten Depths, painted in code: walls of rough, mossy blocks laid in courses, and floors of big cracked flagstones
// with puddles in their hollows. Each comes as three pictures that tile: its colour, the bumps of its surface (as a normal map worked out
// from its heights) and how rough it is (wet stone and puddles shine, dry stone does not).
export interface Surfacing {
  readonly map: DataTexture;
  readonly normalMap: DataTexture;
  readonly roughnessMap: DataTexture;
}

interface Texel {
  readonly colour: Rgb;
  readonly height: number;
  readonly rough: number;
}

function picture(data: Uint8Array, size: number, colour: boolean): DataTexture {
  const map = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  map.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

function surfacing(
  size: number,
  texel: (u: number, v: number) => Texel,
  bump: number,
): Surfacing {
  const heights = new Float32Array(size * size);
  const colours = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j += 1)
    for (let i = 0; i < size; i += 1) {
      const t = texel(i / size, j / size);
      const at = j * size + i;
      heights[at] = t.height;
      colours.set(
        [
          Math.round(t.colour[0] * 255),
          Math.round(t.colour[1] * 255),
          Math.round(t.colour[2] * 255),
          255,
        ],
        at * 4,
      );
      const r = Math.round(Math.max(0, Math.min(1, t.rough)) * 255);
      rough.set([r, r, r, 255], at * 4);
    }
  const normals = new Uint8Array(size * size * 4);
  const heightAt = (i: number, j: number): number =>
    heights[((j + size) % size) * size + ((i + size) % size)] ?? 0;
  for (let j = 0; j < size; j += 1)
    for (let i = 0; i < size; i += 1) {
      const dx = (heightAt(i + 1, j) - heightAt(i - 1, j)) * bump;
      const dy = (heightAt(i, j + 1) - heightAt(i, j - 1)) * bump;
      const length = Math.hypot(dx, dy, 1);
      normals.set(
        [
          Math.round((-dx / length) * 127.5 + 127.5),
          Math.round((-dy / length) * 127.5 + 127.5),
          Math.round((1 / length) * 127.5 + 127.5),
          255,
        ],
        (j * size + i) * 4,
      );
    }
  return {
    map: picture(colours, size, true),
    normalMap: picture(normals, size, false),
    roughnessMap: picture(rough, size, false),
  };
}

const stoneTones: readonly Rgb[] = [
  hex("#59625f"),
  hex("#4b5553"),
  hex("#646c66"),
  hex("#535a57"),
  hex("#5d5a52"),
];
const moss = hex("#3f5a2c");
const grime = hex("#2a2f2c");

// A lattice point's own random value, 0 to 1.
const random = (x: number, y: number): number => {
  const s = Math.sin(x * 91.7 + y * 47.3) * 9731.17;
  return s - Math.floor(s);
};

// Walls: courses of blocks a quarter of the tile high, each course shifted, blocks of differing lengths; deep mortar, chipped edges, moss
// low down and in the joints.
export function wallSurfacing(size: number): Surfacing {
  const courses = 4;
  return surfacing(
    size,
    (u, v) => {
      const row = Math.floor(v * courses);
      const inRow = v * courses - row;
      const shift = random(row, 3) * 0.5;
      const along = (u + shift) * 3;
      const block = Math.floor(
        along + (random(Math.floor(along), row) - 0.5) * 0.3,
      );
      const inBlock = along - block;
      const edge = Math.min(
        inRow,
        1 - inRow,
        inBlock * 1.6,
        (1 - inBlock) * 1.6,
      );
      const grain =
        noise(u * 40, v * 40, row) * 0.6 + noise(u * 9, v * 9, block) * 0.4;
      const chips = smooth(0.7, 0.9, noise(u * 22, v * 22, 5)) * 0.25;
      const height =
        smooth(0.02, 0.09, edge - chips * 0.08) * (0.85 + grain * 0.15);
      const tone =
        stoneTones[Math.abs(block * 7 + row * 3) % stoneTones.length] ??
        hex("#59625f");
      let colour = shade(tone, 0.8 + grain * 0.35);
      colour = mix(colour, grime, 1 - smooth(0.02, 0.08, edge));
      const mossy =
        smooth(0.55, 0.75, noise(u * 6, v * 6, 11)) *
          (1 - smooth(0.2, 0.55, v)) +
        (1 - smooth(0.01, 0.05, edge)) * 0.4;
      colour = mix(
        colour,
        shade(moss, 0.8 + grain * 0.4),
        Math.min(1, mossy) * 0.8,
      );
      return { colour, height, rough: 0.94 - mossy * 0.04 };
    },
    5,
  );
}

// Floors: flagstones of uneven shapes (the nearest of a jittered lattice of centres), cracks and dirt in the joints, and puddles of
// damp in the low places: dark, and only a little glossy, never mirror-bright.
export function floorSurfacing(size: number): Surfacing {
  const cells = 3;
  return surfacing(
    size,
    (u, v) => {
      let nearest = 9;
      let second = 9;
      let owner = 0;
      for (let a = -1; a <= 1; a += 1)
        for (let b = -1; b <= 1; b += 1) {
          const cx = Math.floor(u * cells) + a;
          const cy = Math.floor(v * cells) + b;
          const wx = ((cx % cells) + cells) % cells;
          const wy = ((cy % cells) + cells) % cells;
          const px = (cx + 0.2 + random(wx, wy) * 0.6) / cells;
          const py = (cy + 0.2 + random(wy + 7, wx + 3) * 0.6) / cells;
          const d = Math.hypot(u - px, v - py);
          if (d < nearest) {
            second = nearest;
            nearest = d;
            owner = wx * 5 + wy;
          } else if (d < second) second = d;
        }
      const joint = (second - nearest) * cells;
      const grain =
        noise(u * 30, v * 30, owner) * 0.6 + noise(u * 7, v * 7, 3) * 0.4;
      const crack =
        smooth(0.48, 0.5, noise(u * 14, v * 14, owner * 2)) *
        (1 - smooth(0.5, 0.52, noise(u * 14, v * 14, owner * 2)));
      const height =
        smooth(0.0, 0.08, joint) * (0.8 + grain * 0.2) - crack * 0.3;
      const tone = stoneTones[owner % stoneTones.length] ?? hex("#59625f");
      let colour = shade(tone, 0.72 + grain * 0.35);
      colour = mix(colour, grime, 1 - smooth(0.0, 0.06, joint));
      colour = mix(colour, grime, crack * 0.8);
      colour = mix(
        colour,
        shade(moss, 0.7),
        (1 - smooth(0.0, 0.035, joint)) *
          smooth(0.5, 0.7, noise(u * 5, v * 5, 4)) *
          0.8,
      );
      const puddle = smooth(0.7, 0.78, noise(u * 3 + 10, v * 3, 9));
      colour = mix(colour, shade(colour, 0.55), puddle * 0.6);
      return {
        colour,
        height: height * (1 - puddle * 0.8),
        rough: 0.93 - puddle * 0.35,
      };
    },
    4,
  );
}
