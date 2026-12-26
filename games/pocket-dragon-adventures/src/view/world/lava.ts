import { noise, paintByUv, smooth } from "../paint.ts";

// The molten cracks: plates of black crust afloat on glowing rock, thin veins breaking them up.
export function lavaPicture(): ReturnType<typeof paintByUv> {
  return paintByUv(256, 256, (u, v) => {
    const { off } = crackAt(u, v);
    const vein = Math.abs(noise(u * 19, v * 19, 8) - 0.5);
    const seam = 1 - smooth(0.03, 0.2 + 0.12 * noise(u * 7, v * 7, 2), off);
    const thin = 0.55 * (1 - smooth(0.0, 0.05, vein));
    const glow = Math.min(1, Math.max(seam, thin * seam + thin * 0.5));
    const level = 0.03 + glow * 0.97;
    return [level, level * (0.45 + 0.4 * glow), level * (0.15 + 0.35 * glow)];
  });
}

// How far a point is from the seams between the plates (nearest and next nearest of a jittered lattice of middles).
function crackAt(u: number, v: number): { readonly off: number } {
  const cells = 5;
  let nearest = 9;
  let second = 9;
  for (let a = -1; a <= 1; a += 1)
    for (let b = -1; b <= 1; b += 1) {
      const cx = Math.floor(u * cells) + a;
      const cy = Math.floor(v * cells) + b;
      const wx = ((cx % cells) + cells) % cells;
      const wy = ((cy % cells) + cells) % cells;
      const d = Math.hypot(
        u * cells - (cx + 0.15 + noise(wx * 3.7, wy * 5.1, 1) * 0.7),
        v * cells - (cy + 0.15 + noise(wx * 2.3, wy * 7.9, 6) * 0.7),
      );
      if (d < nearest) {
        second = nearest;
        nearest = d;
      } else if (d < second) second = d;
    }
  return { off: second - nearest };
}
