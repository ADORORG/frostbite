import { Color, MeshPhysicalMaterial } from "three";

import type { HeroId } from "../../rules/constants.ts";
import type { Cloths } from "./cloths.ts";

// What else each of them has to wear: the same cut in other colours, the first as they are drawn in the book. The wardrobe goes round them.
const colours: Readonly<
  Record<
    HeroId,
    readonly {
      readonly bottom: string;
      // The colour of the light in it, for a cloth with a sheen of its own.
      readonly sheen?: string;
      readonly top: string;
    }[]
  >
> = {
  ali: [
    { bottom: "#4a4e36", top: "#94958f" },
    { bottom: "#2a2f4a", top: "#a8552e" },
    { bottom: "#5b3a26", top: "#2f6e62" },
  ],
  heerah: [
    { bottom: "#0a7a74", sheen: "#2fb9bd", top: "#0d8b83" },
    { bottom: "#971a48", sheen: "#e0607f", top: "#a81f52" },
    { bottom: "#472596", sheen: "#8f6be6", top: "#5530ad" },
  ],
  kai: [
    { bottom: "#22356f", top: "#22356f" },
    { bottom: "#6b2247", top: "#6b2247" },
    { bottom: "#1d5a4a", top: "#1d5a4a" },
  ],
  zora: [
    { bottom: "#b39bdc", top: "#b9a2e2" },
    { bottom: "#e3a23c", top: "#ecb04c" },
    { bottom: "#5cb3b0", top: "#6cc4c0" },
  ],
};
// Changes what they wear, the new colour coming through the cloth (`much` of the way there this frame).
export function recolour(
  hero: HeroId,
  cloths: Cloths,
  outfit: number,
  much: number,
): void {
  const to = colours[hero][outfit];
  if (to === undefined) return;
  for (const part of ["bottom", "top"] as const) {
    const material = cloths[part];
    material.color.lerp(paint.set(to[part]), much);
    if (material instanceof MeshPhysicalMaterial)
      material.sheenColor.lerp(paint.set(to.sheen ?? to[part]), much);
  }
}
const paint = new Color();
