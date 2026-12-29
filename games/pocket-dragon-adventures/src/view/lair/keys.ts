import { Color, type Object3D } from "three";

import { has } from "../../rules/state.ts";
import type { Lair } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { metres, setDown } from "./build.ts";

// The three keys to the Lair where they lie, turning in a glow of their own colour, till the dragon has them.
const names = ["KeyMoon", "KeyDrop", "KeyStar"] as const;
const colours = [
  new Color("#cfe4ff"),
  new Color("#8dff3a"),
  new Color("#ffd84a"),
] as const;

export const buildKeys = (): Object3D[] =>
  names.map((name) => setDown(name, null, 0, 1.9));

export function layKeys(
  keys: readonly Object3D[],
  lair: Lair,
  shown: boolean,
  time: number,
  glows: Glows,
  from: number,
): number {
  let glow = from;
  keys.forEach((key, k) => {
    const at = lair.keyAt[k] ?? null;
    key.visible =
      shown && lair.stage === 0 && at !== null && !has(lair.keys, k);
    if (at === null || !key.visible) return;
    key.position.set(
      metres(at.x),
      0.85 + 0.09 * Math.sin(time * 2 + k),
      metres(at.z),
    );
    key.rotation.y = time * 1.4;
    glows.set(
      glow,
      key.position,
      1.5,
      colours[k] ?? colours[0],
      0.35 + 0.1 * Math.sin(time * 5),
      0,
    );
    glow += 1;
  });
  return glow;
}
