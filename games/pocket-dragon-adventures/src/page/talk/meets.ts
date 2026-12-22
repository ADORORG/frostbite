import { braziers, eggs, runeStones, traps, vines } from "../../rules/level.ts";
import { crackedWalls } from "../../rules/secrets.ts";
import { has } from "../../rules/state.ts";
import type { PlayState } from "../../rules/types.ts";
import { shrineReady } from "../../rules/world.ts";
import type { HintKey } from "../../script/speech.ts";
import { close, point } from "./near.ts";

// What each hint is said about: true once the dragon is near one that is still there.
export const meets: Readonly<Record<HintKey, (state: PlayState) => boolean>> = {
  begin: (state) => state.tick > 75,
  brazier: (state) =>
    braziers.some((at, k) => !has(state.lit, k) && close(state, point(at))),
  egg: (state) =>
    eggs
      .slice(0, 2)
      .some((at, k) => !has(state.eggs, k) && close(state, point(at))),
  rune: (state) =>
    runeStones.some((at, k) => !has(state.read, k) && close(state, point(at))),
  shrine: (state) => shrineReady(state) && state.eggs === 0b11,
  trap: (state) =>
    traps.some(
      (x, k) =>
        !has(state.dark, k) &&
        close(state, { x0: x, x1: x, z0: -22_000, z1: -18_000 }),
    ),
  vine: (state) =>
    vines.some((box, k) => !has(state.burnt, k) && close(state, box)),
  wall: (state) =>
    crackedWalls.some((box, k) => !has(state.broken, k) && close(state, box)),
};
export const hintOrder: readonly HintKey[] = [
  "begin",
  "trap",
  "wall",
  "egg",
  "rune",
  "vine",
  "brazier",
  "shrine",
];
