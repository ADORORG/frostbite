import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RGBAFormat,
  SRGBColorSpace,
  UnsignedByteType,
} from "three";

import { hex, mix, noise, shade, smooth } from "../paint.ts";

// The picture on the shrine's seal, an original drawing: a dragon curled round an egg it clutches in both forepaws, head raised and horned,
// one wing spread behind it and one folded, its tail curling up over its back, the egg banded and giving off light. It is drawn as lines
// (x to the right and y up, the seal's rim at 1), which are carved into the stone, inlaid, and lit as neon; the same lines are what the fire
// runs along. Split across the seal's three rings, the picture is whole only when all three turn true.
export type Line = readonly (readonly [number, number])[];

// A smooth curve through points (Catmull-Rom), `each` samples to a span, closed back to its start if asked.
function curve(
  points: readonly (readonly [number, number])[],
  closed: boolean,
  each: number,
): Line {
  const n = points.length;
  const at = (i: number): readonly [number, number] =>
    points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))] ?? [0, 0];
  const out: [number, number][] = [];
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < each; s += 1) {
      const t = s / each;
      const f = (a: number, b: number, c: number, d: number): number =>
        0.5 *
        (2 * b +
          (-a + c) * t +
          (2 * a - 5 * b + 4 * c - d) * t * t +
          (-a + 3 * b - 3 * c + d) * t * t * t);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push([...(closed ? at(0) : at(n - 1))]);
  return out;
}

const ellipse = (cx: number, cy: number, rx: number, ry: number): Line =>
  Array.from({ length: 49 }, (_, k) => {
    const a = (k / 48) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const;
  });

// The drawing, stroke by stroke in the order the fire traces it: the egg and its band, the paws on it with their claws, the head (an eye,
// two horns), the back and belly, the tail and its tip, then the two wings and their ribs. Each stroke is a kind ("e" an ellipse: its
// middle and radii; "c" a curve, "o" a closed curve, then how many samples to a span) and its points.
const strokes = [
  "e 0.04 -0.06 0.22 0.3",
  "c3 -0.19 -0.04 -0.12 0.03 -0.05 -0.04 0.02 0.03 0.09 -0.04 0.16 0.03 0.24 -0.03",
  "c8 -0.38 0.14 -0.3 0.08 -0.2 0.1",
  "c2 -0.2 0.1 -0.14 0.16",
  "c2 -0.2 0.1 -0.11 0.1",
  "c2 -0.2 0.1 -0.14 0.04",
  "c8 -0.16 -0.48 -0.06 -0.4 0.02 -0.36",
  "c2 0.02 -0.36 0.08 -0.29",
  "c2 0.02 -0.36 0.11 -0.35",
  "c2 0.02 -0.36 0.08 -0.43",
  "o8 -0.62 0.4 -0.58 0.58 -0.4 0.67 -0.22 0.63 -0.05 0.57 0.02 0.52 -0.06 0.47 -0.22 0.45 -0.36 0.38",
  "e -0.27 0.56 0.035 0.025",
  "c8 -0.42 0.64 -0.5 0.76 -0.6 0.87",
  "c8 -0.32 0.66 -0.34 0.78 -0.4 0.89",
  "c8 -0.62 0.4 -0.64 0.2 -0.56 -0.05 -0.48 -0.32 -0.3 -0.52 -0.02 -0.6 0.26 -0.56 0.46 -0.4 0.54 -0.16",
  "c8 -0.36 0.38 -0.38 0.2 -0.32 0.02",
  "c8 0.54 -0.16 0.62 0.06 0.66 0.26 0.58 0.42 0.46 0.44",
  "c3 0.51 0.53 0.46 0.44 0.37 0.5",
  "c8 -0.56 0.18 -0.72 0.4 -0.86 0.48 -0.93 0.3 -0.84 0.1 -0.72 0 -0.6 -0.02",
  "c3 -0.72 0.4 -0.78 0.14",
  "c3 -0.86 0.48 -0.86 0.24",
  "c8 0.1 0.28 0.22 0.58 0.44 0.8 0.66 0.78 0.8 0.6 0.7 0.52 0.76 0.4 0.62 0.36 0.4 0.3",
  "c3 0.44 0.8 0.48 0.46",
  "c3 0.66 0.78 0.62 0.48",
];

function strokeOf(text: string): Line {
  const [kind = "c", ...rest] = text.split(" ");
  const numbers = rest.map(Number);
  if (kind === "e")
    return ellipse(
      numbers[0] ?? 0,
      numbers[1] ?? 0,
      numbers[2] ?? 0,
      numbers[3] ?? 0,
    );
  const points = Array.from(
    { length: Math.floor(numbers.length / 2) },
    (_, k) => [numbers[k * 2] ?? 0, numbers[k * 2 + 1] ?? 0] as const,
  );
  return curve(points, kind.startsWith("o"), Number(kind.slice(1)) || 8);
}

export const sealLines: readonly Line[] = strokes.map(strokeOf);

// The ring boundaries (as a share of the rim): the middle ring from the first to the second, the outer ring from the second to the rim.
export const ringEdges = [0.42, 0.72] as const;

// Every point of the drawing in tracing order, with how far along the whole drawing each lies (0 to 1).
export function traced(): {
  readonly points: Line;
  readonly along: readonly number[];
} {
  const points = sealLines.flat();
  const steps = points.map((point, index) => {
    const before = points[index - 1];
    return before === undefined
      ? 0
      : Math.hypot(point[0] - before[0], point[1] - before[1]);
  });
  const total = steps.reduce((sum, step) => sum + step, 0);
  let sum = 0;
  return {
    along: steps.map((step) => {
      sum += step;
      return sum / total;
    }),
    points,
  };
}

const picture = (
  data: Uint8Array,
  size: number,
  colour: boolean,
): DataTexture => {
  const map = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  map.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
};

// Paints the seal: its stone (with the rings' grooves and the drawing carved and inlaid), and its light (the drawing as neon, the egg
// glowing; in its green, how far along the drawing the fire must run to reach each line). `size` texels square.
export function paintSeal(size: number): {
  readonly map: DataTexture;
  readonly glow: DataTexture;
} {
  const core = new Float32Array(size * size);
  const halo = new Float32Array(size * size);
  // How far along the drawing the fire reaches each texel (0 to 1), from the nearest line.
  const order = new Float32Array(size * size).fill(1);
  let share = 0;
  const stamp = (
    cx: number,
    cy: number,
    radius: number,
    into: Float32Array,
  ): void => {
    const r = Math.ceil(radius);
    for (
      let y = Math.max(0, Math.floor(cy) - r);
      y <= Math.min(size - 1, Math.ceil(cy) + r);
      y += 1
    )
      for (
        let x = Math.max(0, Math.floor(cx) - r);
        x <= Math.min(size - 1, Math.ceil(cx) + r);
        x += 1
      ) {
        const k = 1 - Math.hypot(x - cx, y - cy) / radius;
        const index = y * size + x;
        if (k > (into[index] ?? 0)) {
          into[index] = k;
          if (into === halo) order[index] = share;
        }
      }
  };
  // Texel rows run from the bottom of the picture up, as the texture is read.
  const toPixel = (point: readonly [number, number]): [number, number] => [
    (point[0] * 0.98 + 1) * 0.5 * size,
    (point[1] * 0.98 + 1) * 0.5 * size,
  ];
  const { along } = traced();
  let counted = 0;
  for (const line of sealLines) {
    counted += 1;
    for (let i = 1; i < line.length; i += 1) {
      counted += 1;
      share = along[counted - 1] ?? 1;
      const a = toPixel(line[i - 1] ?? [0, 0]);
      const b = toPixel(line[i] ?? [0, 0]);
      const steps = Math.max(
        1,
        Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])),
      );
      for (let s = 0; s <= steps; s += 1) {
        const x = a[0] + ((b[0] - a[0]) * s) / steps;
        const y = a[1] + ((b[1] - a[1]) * s) / steps;
        stamp(x, y, size / 170, core);
        stamp(x, y, size / 55, halo);
      }
    }
  }
  const colour = new Uint8Array(size * size * 4);
  const light = new Uint8Array(size * size * 4);
  const stone = hex("#3a3f48");
  const deep = hex("#14161b");
  const inlay = hex("#b89a5e");
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const r = Math.hypot(u * 2 - 1, v * 2 - 1);
      const index = y * size + x;
      const ink = core[index] ?? 0;
      const soft = halo[index] ?? 0;
      const grain =
        noise(u * 60, v * 60, 3) * 0.6 + noise(u * 14, v * 14, 9) * 0.4;
      let rgb = shade(stone, 0.72 + grain * 0.4 - r * 0.12);
      // The grooves between the rings and round the rim.
      const groove = Math.max(
        ...[...ringEdges, 0.985].map(
          (edge) => 1 - smooth(0, 0.012, Math.abs(r - edge)),
        ),
      );
      rgb = mix(rgb, deep, groove * 0.9);
      // The drawing carved in (a dark cut) and inlaid with old gold.
      rgb = mix(rgb, deep, smooth(0.05, 0.5, soft) * 0.55);
      rgb = mix(rgb, inlay, smooth(0.1, 0.6, ink));
      // The egg's face, a little paler.
      const egg = Math.hypot(
        ((u * 2 - 1) / 0.98 - 0.04) / 0.22,
        ((v * 2 - 1) / 0.98 + 0.06) / 0.3,
      );
      rgb = mix(rgb, hex("#5a5f70"), (1 - smooth(0.9, 1, egg)) * 0.35);
      const at = index * 4;
      colour.set(
        [...rgb.map((c) => Math.round(Math.min(1, c) * 255)), 255],
        at,
      );
      const glow = Math.max(
        smooth(0.05, 0.6, ink),
        soft * soft * 0.35,
        (1 - smooth(0.2, 1, egg)) * 0.45,
      );
      const value = Math.round(Math.min(1, glow) * 255);
      // Red: how bright; green: how far along the drawing the fire must run to reach it.
      light.set([value, Math.round((order[index] ?? 1) * 255), value, 255], at);
    }
  return {
    glow: picture(light, size, false),
    map: picture(colour, size, true),
  };
}
