import {
  Color,
  type DataTexture,
  LatheGeometry,
  MeshPhysicalMaterial,
  Vector2,
} from "three";

import { mix, noise, paintByUv, type Rgb, smooth } from "../dragon/paint.ts";

// The rare neon eggs: smooth eggs of dark glass with glowing neon swirls and spirals running over them, each its own colour (pink, cyan,
// green, violet, blue). The swirls are their light, so they glow in the dark and bloom.
export const neon: readonly Rgb[] = [
  [1, 0.31, 0.72],
  [0.25, 0.91, 1],
  [0.29, 1, 0.6],
  [0.64, 0.36, 1],
  [0.31, 0.55, 1],
];

// An egg of height 1 standing on its base: wider below its middle, rounder at the bottom, a little pointed at the top.
export function eggShape(segments = 24): LatheGeometry {
  const profile: Vector2[] = [];
  const rows = 18;
  for (let i = 0; i <= rows; i += 1) {
    const t = i / rows;
    const radius =
      0.37 * Math.pow(Math.sin(Math.PI * t), 0.82) * (1.08 - 0.22 * t);
    profile.push(new Vector2(Math.max(0.0005, radius), t));
  }
  return new LatheGeometry(profile, segments);
}

// The glowing pattern: swirling bands running round and up the shell, and two spirals, in the egg's own colour.
function pattern(
  seed: number,
  size: number,
): { readonly glow: DataTexture; readonly shell: DataTexture } {
  const spirals = [
    [0.2 + seed * 0.13, 0.55],
    [0.68 + seed * 0.07, 0.32],
  ] as const;
  const lines = (u: number, v: number): number => {
    const swirl = Math.sin(
      (u * 3 + v * 2.2 + noise(u * 4 + seed, v * 4, seed) * 0.9) * Math.PI * 2,
    );
    let line = 1 - smooth(0.05, 0.16, Math.abs(swirl));
    for (const [cu, cv] of spirals) {
      const du = ((u - cu + 1.5) % 1) - 0.5;
      const dv = (v - cv) * 0.55;
      const r = Math.hypot(du, dv);
      if (r > 0.16) continue;
      const turn = Math.atan2(dv, du) / (Math.PI * 2);
      const ring = (r / 0.03 - turn + 10) % 1;
      line = Math.max(
        line,
        (1 - smooth(0.12, 0.26, Math.abs(ring - 0.5))) *
          (1 - smooth(0.12, 0.16, r)),
      );
    }
    return line;
  };
  const glow = paintByUv(size, size, (u, v) => {
    const line = lines(u, v);
    const grey = 0.18 + line * 0.82;
    return [grey, grey, grey];
  });
  const shell = paintByUv(size, size, (u, v) => {
    const deep: Rgb = [0.05, 0.04, 0.09];
    return mix(
      deep,
      [0.16, 0.14, 0.22],
      noise(u * 6, v * 6, seed) * 0.6 + lines(u, v) * 0.2,
    );
  });
  return { glow, shell };
}

export function eggMaterial(
  colour: Rgb,
  seed: number,
  size = 256,
): MeshPhysicalMaterial {
  const { glow, shell } = pattern(seed, size);
  return new MeshPhysicalMaterial({
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    emissive: new Color().setRGB(colour[0], colour[1], colour[2], "srgb"),
    emissiveIntensity: 2.4,
    emissiveMap: glow,
    map: shell,
    metalness: 0.1,
    roughness: 0.25,
  });
}
