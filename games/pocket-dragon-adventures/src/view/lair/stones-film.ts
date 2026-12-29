import { sockets, stoneStarts } from "../../rules/places.ts";
import { ease } from "../beast/stance.ts";
import { metres } from "./build.ts";
import { eye, look } from "./climb-film.ts";
import { hatchBeats, riseBeats } from "./stone-times.ts";

// The films of the loading floor's stones, as places for the camera: low along the floor as they heave up out of it, then past them to the
// sockets as the shapes light; and, all home, from behind the sockets, the dragon looking on over them, in on each as it opens, and back for
// the cheer.
const middle = {
  x: metres(sockets[1]?.x ?? 0),
  z: metres(sockets[1]?.z ?? 0),
};
const rising = {
  x: metres(stoneStarts[1]?.x ?? 0),
  z: metres(stoneStarts[1]?.z ?? 0),
};

export function risingShot(s: number): void {
  if (s < riseBeats.signs - 0.35) {
    const t = ease(s / 2.6);
    eye.set(rising.x - 4.6 + 1.5 * t, 0.75 + 0.5 * t, rising.z - 3.9 - 0.5 * t);
    look.set(rising.x + 0.4 - 0.6 * t, 0.55 + 0.25 * t, rising.z + 0.4);
  } else {
    // Over the tops of them, to the three shapes.
    const t = ease((s - riseBeats.signs + 0.35) / 2.2);
    eye.set(middle.x + 0.9 * (1 - t), 2.5 + 0.35 * t, middle.z - 8.6 + 1.3 * t);
    look.set(middle.x, 1.65, middle.z);
  }
}

export function hatchShot(s: number, pattern: readonly number[]): void {
  const { cheer, each, opens, runs } = hatchBeats;
  const [x, z] = [middle.x, middle.z];
  if (s < opens - 0.35) {
    const t = ease(s / 1.8);
    eye.set(x - 3.4 + 0.8 * t, 1.5, z + 5.8 - 0.5 * t);
    look.set(x, 0.85, z);
    return;
  }
  if (s < cheer) {
    // Across from each to the next, in the order they open.
    const along = Math.max(0, Math.min(2, (s - opens + 0.1) / each));
    const from = Math.floor(along);
    const to = Math.min(2, from + 1);
    const t = ease((along - from - 0.45) / 0.55);
    const at = (k: number): number =>
      metres(sockets[pattern.indexOf(k)]?.x ?? 0);
    const on = at(from) + (at(to) - at(from)) * t;
    eye.set(on * 0.85 + x * 0.15 - 0.7, 1.15, z + 4.5);
    look.set(on, 0.95, z + 0.5);
    return;
  }
  const t = ease((s - cheer) / 0.9);
  const off = ease((s - runs + 0.3) / 1.2);
  eye.set(x - 0.5 + 1.4 * off, 1 + 1.4 * off, z + 4.7 + 0.2 * t + 1.6 * off);
  look.set(x, 0.6 + 0.2 * off, z + 1.2 - 2.2 * off);
}
