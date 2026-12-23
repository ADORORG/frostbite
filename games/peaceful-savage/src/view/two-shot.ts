import { Vector3 } from "three";

import type { Box } from "../rules/geometry.ts";
import { clearance } from "./clearance.ts";

// Where the camera best stands to hold two at once: the lead's head, and the face of whoever they are with, or the thing being made. It
// tries the whole ring round the two of them and takes the place where neither stands before the other, nothing solid is in the way, a
// thing with a front is seen from it, and the lead's face is seen rather than their back.
export interface Two {
  readonly from: Vector3;
  readonly to: Vector3;
  // How far off, and how much higher than the two of them.
  readonly distance: number;
  readonly lift: number;
  // The way the thing being made faces, if it has a front.
  readonly faces?: Vector3 | null;
  // The way the lead is turned.
  readonly facing: number;
  readonly walls: readonly Box[];
}

const places = 32;

export function twoShot(two: Two): Vector3 {
  const middle = two.from.clone().lerp(two.to, 0.5);
  let best = middle.clone();
  let most = Number.NEGATIVE_INFINITY;
  for (let k = 0; k < places; k += 1) {
    const angle = (k / places) * Math.PI * 2;
    const way = new Vector3(Math.sin(angle), 0, Math.cos(angle));
    const stand = middle.clone().addScaledVector(way, two.distance);
    const [a, b] = [two.from, two.to].map((at) =>
      at.clone().sub(stand).setY(0).normalize(),
    );
    // How far apart the two are seen, side by side.
    const apart = Math.abs(
      (a?.x ?? 0) * (b?.z ?? 0) - (a?.z ?? 0) * (b?.x ?? 0),
    );
    const open = Math.min(
      clearance(two.to, stand, two.walls, 0.2),
      clearance(two.from, stand, two.walls, 0.2),
    );
    const front = two.faces == null ? 1 : way.dot(two.faces);
    const face = Math.sin(two.facing) * way.x + Math.cos(two.facing) * way.z;
    const worth =
      Math.min(apart, 0.3) * 6 +
      open * 5 +
      Math.min(front, 0.75) * 4 +
      Math.max(-0.4, Math.min(0.5, face)) * 1.2;
    if (worth > most + 1e-6) {
      most = worth;
      best = stand;
    }
  }
  return best.setY(middle.y + two.lift);
}
