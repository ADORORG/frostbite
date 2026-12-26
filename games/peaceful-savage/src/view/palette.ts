import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
} from "three";

export { painted, type PaintParameters } from "./stuff.ts";

// The book's look in one place: a warm painted world whose grey state and gold state are two palettes of the same paint. Every painted
// material is given the colour of its room (0 grey to 1 full) and mixes toward grey by it, after it is lit, so a room greys and warms
// back as one. Glowing gold line-work is never greyed: it is the magic coming back.
export interface Tone {
  // How solid what is painted with it is (1, or less for one of the family who would stand between the camera and the lead).
  readonly fade?: { value: number };
  value: number;
}

// A material that glows and is never greyed.
export const glowing = (colour: Color | string, strength = 2.2) =>
  new MeshStandardMaterial({
    color: colour,
    emissive: colour,
    emissiveIntensity: strength,
    roughness: 0.4,
  });

// A small seeded noise for textures (the view's own; the rules never use it).
export function noise(seed: number): () => number {
  let state = seed >>> 0 || 7;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4_294_967_296;
  };
}

// A texture painted pixel by pixel: `paintPixel` gives each one its colour as four bytes.
export function texture(
  size: number,
  paintPixel: (
    x: number,
    y: number,
  ) => readonly [number, number, number, number],
  repeat = 1,
): DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const pixel = paintPixel(x, y);
      data.set(pixel, (y * size + x) * 4);
    }
  const made = new DataTexture(data, size, size, RGBAFormat);
  made.colorSpace = SRGBColorSpace;
  made.wrapS = RepeatWrapping;
  made.wrapT = RepeatWrapping;
  made.repeat.set(repeat, repeat);
  made.magFilter = LinearFilter;
  made.minFilter = LinearMipmapLinearFilter;
  made.generateMipmaps = true;
  made.needsUpdate = true;
  return made;
}

const byte = (value: number): number =>
  Math.max(0, Math.min(255, Math.round(value)));

// A colour as the three bytes a picture stores (colours are kept linear in the scene; pictures are sRGB).
const spare = { b: 0, g: 0, r: 0 };
export function srgb(colour: Color): [number, number, number] {
  colour.getRGB(spare, SRGBColorSpace);
  return [byte(spare.r * 255), byte(spare.g * 255), byte(spare.b * 255)];
}

// Visible brushwork: a colour broken by soft streaks, as an oil painting's flat areas are.
export function brushed(
  base: string,
  seed: number,
  repeat = 2,
  strength = 1,
): DataTexture {
  const [red, green, blue] = srgb(new Color(base));
  const random = noise(seed);
  const streaks = Array.from({ length: 64 }, () => random() * 0.16 - 0.08);
  return texture(
    64,
    (x, y) => {
      const lift =
        ((streaks[(x + Math.floor(y / 6)) % 64] ?? 0) +
          (random() - 0.5) * 0.05) *
        strength;
      return [
        byte(red + lift * 255),
        byte(green + lift * 255),
        byte(blue + lift * 1.2 * 255),
        255,
      ];
    },
    repeat,
  );
}

// The gold line-work that runs through whatever is magic (the tree's third strand): arcs and strokes of light on nothing, for an emissive
// map. It joins up with itself at every edge.
export function sigils(seed: number, density = 1): DataTexture {
  const random = noise(seed);
  const size = 256;
  const strokes = Array.from({ length: Math.round(18 * density) }, () => ({
    a: random() * Math.PI,
    r: 16 + random() * 40,
    x: random() * size,
    y: random() * size,
  }));
  const across = (d: number): number =>
    d > size / 2 ? d - size : d < -size / 2 ? d + size : d;
  return texture(size, (x, y) => {
    let lit = 0;
    for (const s of strokes) {
      const [dx, dy] = [across(x - s.x), across(y - s.y)];
      const d = Math.hypot(dx, dy);
      if (d > s.r + 4) continue;
      if (Math.sin(Math.atan2(dy, dx) * 3 + s.a) > 0)
        lit = Math.max(lit, 1 - Math.abs(d - s.r) / 3.2);
      if (d < s.r)
        lit = Math.max(
          lit,
          1 - Math.abs(dx * Math.sin(s.a) - dy * Math.cos(s.a)) / 2.4,
        );
    }
    const much = byte(255 * Math.min(1, lit * 1.6));
    return [much, much * 0.8, much * 0.35, 255];
  });
}

// A soft round glow, bright in the middle and gone at the edge, for light that hangs in the air.
let glowTexture: DataTexture | null = null;
export function softGlow(): DataTexture {
  glowTexture ??= texture(64, (x, y) => {
    const d = Math.min(1, Math.hypot(x - 31.5, y - 31.5) / 31.5);
    const a = Math.pow(1 - d, 2.2);
    return [255, 255, 255, byte(a * 255)];
  });
  glowTexture.colorSpace = "";
  return glowTexture;
}

// A painted night for the hall's vault: stars of every size on black (an emissive picture, so only the stars glow).
export function starMap(seed: number): DataTexture {
  const random = noise(seed);
  const stars = Array.from({ length: 140 }, () => ({
    r: 0.6 + random() ** 3 * 3,
    x: random() * 256,
    y: random() * 256,
  }));
  return texture(256, (x, y) => {
    let light = 0;
    for (const star of stars) {
      const d = Math.hypot(x - star.x, y - star.y);
      if (d < star.r * 3)
        light = Math.max(
          light,
          Math.max(0, 1 - d / star.r) +
            (star.r > 2.4 &&
            (Math.abs(x - star.x) < 0.8 || Math.abs(y - star.y) < 0.8)
              ? Math.max(0, 1 - d / (star.r * 3))
              : 0),
        );
    }
    const v = byte(Math.min(1, light) * 255);
    return [v, byte(v * 0.92), byte(v * 0.75), 255];
  });
}
