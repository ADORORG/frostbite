import { type PerspectiveCamera, Vector3 } from "three";

import type { Box } from "../rules/geometry.ts";
import type { PlayState } from "../rules/types.ts";
import { pipeBeats as b, pipingAt } from "./beast/piping.ts";
import { ease } from "./beast/stance.ts";
import { pulledIn } from "./camera.ts";
import type { Hero } from "./hero.ts";

// The flute played, filmed as close as a camera goes: its eyes as the gold of the flute comes up into them; its lips on the mouthpiece and
// its paws along the stops; back up the flute from the bell, rings of sound going by; and its eyes again, shut, until it hears.
const lips = new Vector3();
const way = new Vector3();
const want = new Vector3();
const look = new Vector3();
const middle = new Vector3();

// Round it from the way it faces (its left +), out from its lips, up from them; then what is looked at, the same way.
type Shot = readonly [number, number, number, number, number, number];
const place = (
  into: Vector3,
  yaw: number,
  round: number,
  out: number,
  up: number,
): Vector3 =>
  into
    .set(Math.sin(yaw + round) * out, up, -Math.cos(yaw + round) * out)
    .add(lips);

function shotAt(s: number): Shot {
  if (s < b.plays) {
    const t = ease(s / b.plays);
    return [0.24 - 0.12 * t, 0.66 - 0.1 * t, 0.2 - 0.04 * t, 0, 0, 0.11];
  }
  if (s < b.down) {
    const t = (s - b.plays) / (b.down - b.plays);
    return [0.95 - 0.35 * t, 0.6 - 0.05 * t, 0.02 + 0.07 * t, 0, 0.05, -0.05];
  }
  if (s < b.close) {
    const t = (s - b.down) / (b.close - b.down);
    return [-0.34 + 0.26 * t, 0.86 + 0.08 * t, -0.13 + 0.05 * t, 0, 0.08, 0.02];
  }
  const t = ease((s - b.close) / 0.9);
  const jolt = ease((s - b.hears) / 0.14);
  return [-0.2 + 0.1 * t, 0.5 - 0.05 * t + 0.1 * jolt, 0.17, 0, 0, 0.13];
}

export function filmPiper(
  camera: PerspectiveCamera,
  state: PlayState,
  alpha: number,
  hero: Hero,
  shut: readonly Box[],
): boolean {
  const s = pipingAt(state, alpha);
  if (s === null) return false;
  hero.mouth(lips, way);
  // Its head sways; the camera only half goes with it.
  if (middle.distanceTo(lips) > 0.4) middle.copy(lips);
  middle.lerp(lips, 0.12);
  lips.lerp(middle, 0.6);
  const yaw = hero.yaw();
  const [round, out, up, turned, ahead, high] = shotAt(s);
  place(want, yaw, round, out, up);
  camera.position.copy(pulledIn(lips, want, undefined, shut));
  camera.lookAt(place(look, yaw, turned, ahead, high));
  return true;
}
