import { type PerspectiveCamera, Vector3 } from "three";

import type { Box } from "../rules/geometry.ts";
import type { PlayState } from "../rules/types.ts";
import { drinkBeats as b, drinkingAt } from "./beast/drinking.ts";
import { ease } from "./beast/stance.ts";
import { pulledIn } from "./camera.ts";
import type { Hero } from "./hero.ts";

// A potion drunk, filmed close: over the flask at its eyes as it looks at it; from below as the cork goes; along its throat as it drinks, the
// flask up against the light; and from before it, low and drawing back, as the warmth goes through it and out come the hearts.
const lips = new Vector3();
const way = new Vector3();
const middle = new Vector3();
const want = new Vector3();
const look = new Vector3();

// Round it from the way it faces (its left +), out from it, up; then how far up what is looked at is, and how far ahead of it.
type Shot = readonly [number, number, number, number, number];
function shotAt(s: number): Shot {
  if (s < b.bites) {
    const t = ease(s / b.bites);
    return [0.5 - 0.1 * t, 0.95 - 0.12 * t, 0.16 - 0.04 * t, -0.06, 0.05];
  }
  if (s < b.drinks - 0.12) {
    const t = ease((s - b.bites) / 0.7);
    return [-0.62 - 0.12 * t, 0.72, -0.16 + 0.03 * t, 0.03, 0.07];
  }
  if (s < b.done + 0.32) {
    const t = (s - b.drinks + 0.12) / (b.done - b.drinks + 0.44);
    return [1.18 - 0.3 * t, 0.82 - 0.1 * t, -0.03 + 0.12 * t, 0.05, 0.1];
  }
  const t = ease((s - b.hits + 0.1) / 0.95);
  const near = ease((s - b.burps + 0.12) / 0.3);
  return [
    -0.32 + 0.12 * t,
    1.1 + 0.95 * t - 1.05 * near,
    -0.22 + 0.16 * t + 0.1 * near,
    -0.1 * t + 0.1 * near,
    0,
  ];
}

export function filmDrink(
  camera: PerspectiveCamera,
  state: PlayState,
  alpha: number,
  hero: Hero,
  shut: readonly Box[],
): boolean {
  const s = drinkingAt(state, alpha);
  if (s === null) return false;
  hero.mouth(lips, way);
  if (middle.distanceTo(lips) > 0.5) middle.copy(lips);
  middle.lerp(lips, 0.14);
  lips.lerp(middle, 0.75);
  const yaw = hero.yaw();
  const [round, out, up, high, ahead] = shotAt(s);
  want
    .set(Math.sin(yaw + round) * out, up, -Math.cos(yaw + round) * out)
    .add(lips);
  want.y = Math.max(hero.at.y + 0.12, want.y);
  camera.position.copy(pulledIn(lips, want, undefined, shut));
  look.set(Math.sin(yaw) * ahead, high, -Math.cos(yaw) * ahead).add(lips);
  camera.lookAt(look);
  return true;
}
