import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  UnsignedByteType,
} from "three";

// The pictures painted on the dragons, made pixel by pixel in code. A colour is three numbers from 0 to 1, in the screen's own (sRGB)
// scale; `linear` turns one into light, which is what a colour per corner of a shape is read as.
export type Rgb = readonly [number, number, number];

export function hex(value: string): Rgb {
  const n = Number.parseInt(value.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const toLight = (c: number): number =>
  c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
export const linear = (c: Rgb): Rgb => [
  toLight(c[0]),
  toLight(c[1]),
  toLight(c[2]),
];

export const mix = (a: Rgb, b: Rgb, t: number): Rgb => {
  const s = Math.max(0, Math.min(1, t));
  return [
    a[0] + (b[0] - a[0]) * s,
    a[1] + (b[1] - a[1]) * s,
    a[2] + (b[2] - a[2]) * s,
  ];
};

export const shade = (c: Rgb, by: number): Rgb => [
  Math.max(0, Math.min(1, c[0] * by)),
  Math.max(0, Math.min(1, c[1] * by)),
  Math.max(0, Math.min(1, c[2] * by)),
];

export function smooth(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// A smooth, repeatable noise from 0 to 1 at a point in space, for the grain of fur and cloth.
const lattice = (x: number, y: number, z: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const corner = (dx: number, dy: number, dz: number): number =>
    lattice(ix + dx, iy + dy, iz + dz);
  const along = (dy: number, dz: number): number =>
    corner(0, dy, dz) + (corner(1, dy, dz) - corner(0, dy, dz)) * ux;
  const flat = (dz: number): number =>
    along(0, dz) + (along(1, dz) - along(0, dz)) * uy;
  return flat(0) + (flat(1) - flat(0)) * uz;
}

function texture(
  pixels: Uint8Array,
  width: number,
  height: number,
  wrapU: boolean,
): DataTexture {
  const map = new DataTexture(
    pixels,
    width,
    height,
    RGBAFormat,
    UnsignedByteType,
  );
  map.colorSpace = SRGBColorSpace;
  map.wrapS = wrapU ? RepeatWrapping : ClampToEdgeWrapping;
  map.wrapT = ClampToEdgeWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

const put = (pixels: Uint8Array, at: number, colour: Rgb): void => {
  pixels[at] = Math.round(colour[0] * 255);
  pixels[at + 1] = Math.round(colour[1] * 255);
  pixels[at + 2] = Math.round(colour[2] * 255);
  pixels[at + 3] = 255;
};

// A picture for a sculpted ball (see `sculpted`), painted by direction: `colourAt` is asked the colour of each unit direction from the
// ball's centre (+z its front, +y its top), so markings are drawn where they sit on the body, not where they fall on a flat map.
export function paintByDirection(
  width: number,
  height: number,
  colourAt: (x: number, y: number, z: number) => Rgb,
): DataTexture {
  const pixels = new Uint8Array(width * height * 4);
  for (let j = 0; j < height; j += 1) {
    const theta = Math.PI * (1 - (j + 0.5) / height);
    const ring = Math.sin(theta);
    const y = Math.cos(theta);
    for (let i = 0; i < width; i += 1) {
      const phi = Math.PI * 1.5 + ((i + 0.5) / width) * Math.PI * 2;
      put(
        pixels,
        (j * width + i) * 4,
        colourAt(-Math.cos(phi) * ring, y, Math.sin(phi) * ring),
      );
    }
  }
  return texture(pixels, width, height, true);
}

// A picture painted by place on a flat map: `colourAt(u, v)` for u and v from 0 to 1 (u across, repeating when `wrapU`).
export function paintByUv(
  width: number,
  height: number,
  colourAt: (u: number, v: number) => Rgb,
  wrapU = true,
): DataTexture {
  const pixels = new Uint8Array(width * height * 4);
  for (let j = 0; j < height; j += 1)
    for (let i = 0; i < width; i += 1)
      put(
        pixels,
        (j * width + i) * 4,
        colourAt((i + 0.5) / width, (j + 0.5) / height),
      );
  return texture(pixels, width, height, wrapU);
}
