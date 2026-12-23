import type { Vector3 } from "three";

import { type HeroId, heroIds } from "../rules/constants.ts";
import { solidness } from "./clearance.ts";
import type { Family, Tones } from "./family.ts";

// Thins out whoever stands between the camera and the lead (`toward`), but for those the shot is of, and lets them back as they move off.
export function partWays(
  family: Pick<Family, "characters">,
  tones: Tones,
  camera: Vector3,
  toward: Vector3 | null,
  kept: readonly (HeroId | null)[],
  dt: number,
): void {
  for (const hero of heroIds) {
    const { fade } = tones[hero];
    if (fade === undefined) continue;
    const one = family.characters[hero];
    const to =
      toward === null || kept.includes(hero)
        ? 1
        : solidness(
            camera,
            toward,
            one.joint("pelvis").setY(one.joint("pelvis").y - one.legs),
            one.height,
          );
    fade.value += (to - fade.value) * (1 - Math.exp(-14 * dt));
    if (Math.abs(to - fade.value) < 0.04) fade.value = to;
    one.root.visible = fade.value > 0.02;
  }
}
