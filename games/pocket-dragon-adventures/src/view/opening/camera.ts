import { Vector3 } from "three";

import { ease } from "../beast/stance.ts";
import { lastShotEnds, type Shot, shotStarts } from "./story.ts";
import { portalZ } from "./set.ts";

// Each cut's camera, in story time, following the action (`front`, the mean z of the dragons in the picture):
// 1. On the tiger's sleeping eyes, pulling out and up to the four in the burning clearing, square in the way of the falling tree, and
//    flinching back as its crown crashes down at the lens.
// 2. Low, ahead of the four and backing away as they charge at it through whatever lands between them.
// 3. The same ahead of the fliers, lower and rocking with them.
// 4. Beside the line of dragons, tracking with them, then swinging round behind as they leap one by one into the portal dead ahead.
export const eye = new Vector3();
export const look = new Vector3();
const closeEye = new Vector3(-0.72, 0.47, -8.3);
const closeLook = new Vector3(-0.75, 0.44, -8.85);
const wideEye = new Vector3();
const wideLook = new Vector3();

// Points `eye` and `look` for `story` (on a picture taller than it is wide, `upright`, the lens closes in on the dragons); returns the lens and how far the picture is tipped (radians).
export function aim(
  shot: Shot,
  story: number,
  front: number,
  upright: boolean,
): { readonly lens: number; readonly tip: number } {
  const s = story - (shotStarts[shot - 1] ?? 0);
  const near = upright ? 0.76 : 1;
  if (shot === 1) {
    const out = ease((s - 0.42) / 0.85);
    // Up to the tree as it comes over, then down with it.
    const above = ease((s - 1.0) / 0.55) * (1 - ease((s - 1.86) / 0.26));
    const flinch = ease((s - 1.95) / 0.3);
    wideEye.set(
      0.75 + 0.35 * flinch,
      0.8 - 0.42 * above + 0.12 * flinch,
      -5.75 + 0.75 * flinch,
    );
    wideLook.set(0.05, 0.75 + 0.95 * above - 0.3 * flinch, -9.3);
    eye.lerpVectors(closeEye, wideEye, out);
    look.lerpVectors(closeLook, wideLook, out);
    return {
      lens: 26 + (48 * near - 26) * out + 8 * above * near,
      tip: 0.03 * flinch,
    };
  }
  if (shot === 2) {
    eye.set(0.55 - 0.35 * s, 0.72 + 0.1 * Math.sin(s * 2), front + 3.35);
    look.set(0, 0.62, front - 0.6);
    return { lens: 52 * near, tip: 0.035 * Math.sin(s * 3.1) };
  }
  if (shot === 3) {
    eye.set(-0.5 + 0.42 * s, 0.95 + 0.12 * Math.sin(s * 2.4), front + 3.3);
    look.set(0, 1.2, front - 0.5);
    return { lens: 54 * near, tip: 0.07 * Math.sin(s * 2.7 + 0.6) };
  }
  const k = s / (lastShotEnds - shotStarts[3]);
  const swing = ease((k - 0.44) / 0.36);
  const round = (swing * Math.PI) / 2;
  const reach = 1.95 + 1.4 * swing;
  eye.set(
    reach * Math.cos(round),
    0.85 + 0.45 * swing,
    front - reach * Math.sin(round),
  );
  look.set(0, 0.7 + 0.5 * swing, front + (portalZ - front) * swing);
  return { lens: 48 + 4 * swing, tip: 0 };
}
