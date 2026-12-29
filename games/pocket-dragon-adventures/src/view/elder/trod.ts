import { Color, Vector3 } from "three";

import type { Particles, Spray } from "../fx/particles.ts";

// What happens where one of its great feet comes down: the floor jumps, and a ring of dust goes out from under it.
const kicked: Spray = {
  drag: 0.25,
  from: new Color("#8d8598"),
  grow: 2.6,
  kind: 0,
  life: 1.1,
  rise: 0.25,
  size: 0.45,
  strength: 0.42,
  to: new Color("#4a4554"),
};
const at = new Vector3();
const push = new Vector3();
let shaking = 0;

// Returns how hard the camera shakes for it.
export function trod(falls: readonly Vector3[], dust: Particles): number {
  for (const foot of falls) {
    shaking = 0.055;
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 9) * Math.PI * 2;
      push.set(Math.cos(a), 0.12, Math.sin(a));
      dust.emit(
        at
          .copy(foot)
          .addScaledVector(push, 0.5)
          .setY(foot.y + 0.12),
        push.multiplyScalar(2.6),
        kicked,
        0.4,
      );
    }
  }
  shaking *= 0.84;
  return shaking;
}
