import { block } from "@frostbite/game-sdk/pixels";

import type { Spot } from "../rules/grid.ts";
import { countdownTicks } from "../rules/woods/constants.ts";
import { countdownLeft } from "../rules/woods/lair.ts";
import { sceneTicks } from "../rules/woods/scenes.ts";
import type { Base, WoodsState } from "../rules/woods/types.ts";
import { burnAt } from "./finale-end.ts";
import { finaleShare, spilled } from "./finale.ts";
import { colour } from "./palette.ts";
import { middleOf, tileSize } from "./woods-base-tiles.ts";

// DeFu's egg rocket as the screen shows it, flat and in three dimensions (the rules only count down): it fills with eggs as her countdown
// runs, so it is bursting full as the count runs out, and it stops filling once it is defused. In the scene of its leaving it packs in
// any eggs still missing (when Glitchy's hearts ran out first) by `packedShare` of the scene and lifts off, and at `burnShare` it reaches
// the sun and burns up in a flash.
export const packedShare = 0.2;
export const burnShare = 0.64;

// How far into the scene of the rocket leaving the state is, from 0 to 1, or null while that scene is not playing.
export const launchShare = (state: WoodsState): number | null =>
  state.scene?.id === "launch"
    ? Math.min(
        1,
        Math.max(0, (state.tick - state.scene.start) / sceneTicks.launch),
      )
    : null;

const filledBy = (base: Base, tick: number): number =>
  1 - countdownLeft(base, tick) / countdownTicks;

// How full of eggs the rocket is, from 0 (empty) to 1 (bursting); defused, it empties as its eggs pour out in the finale.
export function rocketFill(state: WoodsState, base: Base): number {
  if (state.outcome === "defused")
    return (
      filledBy(base, state.finishTick ?? state.tick) *
      (1 - spilled(finaleShare(state) ?? 0))
    );
  if (state.outcome !== "launched") return filledBy(base, state.tick);
  const { scene } = state;
  if (scene?.id !== "launch") return 1;
  const from = filledBy(base, scene.start);
  const packing =
    (state.tick - scene.start) / (sceneTicks.launch * packedShare);
  return from + (1 - from) * Math.min(1, packing);
}

// Eggs are rolling into the rocket: the countdown runs, nothing has ended it, and no scene plays.
export const loading = (state: WoodsState, base: Base): boolean =>
  base.lairStart >= 0 &&
  state.tick >= base.lairStart &&
  state.outcome === null &&
  state.scene === null &&
  rocketFill(state, base) < 1;

// A little egg, four pixels wide and tall, with its top-left corner at a point.
export function flatEgg(
  context: CanvasRenderingContext2D,
  fill: string,
  x: number,
  y: number,
): void {
  block(context, fill, x + 1, y, 2, 1);
  block(context, fill, x, y + 1, 4, 2);
  block(context, fill, x + 1, y + 3, 2, 1);
}

// A dragon egg three pixels wide and four tall (round on top), with a spot of colour, for the rocket's glass.
const spots = [colour.mint, colour.pink, colour.lavender] as const;
function glassEgg(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  spot: string,
): void {
  block(context, colour.cream, x + 1, y, 1, 1);
  block(context, colour.cream, x, y + 1, 3, 3);
  block(context, spot, x + 1, y + 2, 1, 1);
}

// The rocket's eggs under its clock: a row of eggs filling in from the left, the one being loaded now blinking.
export const pipCount = 12;
export function eggPips(
  context: CanvasRenderingContext2D,
  fill: number,
  tick: number,
  middle: number,
  y: number,
): void {
  const full = Math.floor(fill * pipCount);
  const left = middle - (pipCount * 5 - 1) / 2;
  for (let at = 0; at < pipCount; at += 1) {
    const blink = at === full && Math.floor(tick / 15) % 2 === 0;
    const x = Math.round(left + at * 5);
    flatEgg(context, colour.ink, x + 1, y + 1);
    flatEgg(context, at < full || blink ? colour.cream : "#5d5888", x, y);
  }
}

// The rocket standing on its two tiles by two, flat, from the top-left corner of its 32-pixel box: a white body with a glass belly that
// shows its eggs (nine, in rows of three filled from the bottom), a red nose, bands and fins, and a dark engine. Nearly full it
// shudders, and full its eggs poke out over the top of the glass.
export const eggsSeen = 9;
export function flatRocket(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  fill: number,
  tick: number,
): void {
  const left = x + (fill > 0.9 && Math.floor(tick / 4) % 2 === 0 ? 1 : 0);
  block(context, colour.berry, left + 4, y + 20, 4, 10);
  block(context, colour.berry, left + 24, y + 20, 4, 10);
  block(context, colour.white, left + 8, y + 7, 16, 21);
  block(context, colour.berry, left + 13, y, 6, 2);
  block(context, colour.berry, left + 11, y + 2, 10, 2);
  block(context, colour.berry, left + 9, y + 4, 14, 3);
  block(context, colour.berry, left + 8, y + 8, 16, 2);
  block(context, colour.berry, left + 8, y + 25, 16, 2);
  block(context, "#1d3d6a", left + 10, y + 11, 12, 13);
  const shown = Math.round(fill * eggsSeen);
  for (let at = 0; at < shown; at += 1)
    glassEgg(
      context,
      left + 11 + (at % 3) * 4,
      y + 19 - Math.floor(at / 3) * 4,
      spots[at % 3] ?? colour.mint,
    );
  if (fill >= 1)
    [13, 17].forEach((across, at) =>
      glassEgg(context, left + across, y + 7, spots[at + 1] ?? colour.pink),
    );
  block(context, colour.stoneDark, left + 12, y + 28, 8, 4);
}

// The glass tube from DeFu's egg factory to the rocket, seen from above, in pixels of the whole map: a curve from the factory's east side
// up and over to the rocket's side.
const rocketMiddle = middleOf("R");
export const rocketBox: Spot = {
  x: Math.round((rocketMiddle.x - 1) * tileSize),
  y: Math.round((rocketMiddle.y - 1) * tileSize),
};
const factory = middleOf("F");
const chuteFrom: Spot = {
  x: Math.round((factory.x + 1.3) * tileSize),
  y: Math.round((factory.y - 0.6) * tileSize),
};
const chuteTo: Spot = { x: rocketBox.x + 8, y: rocketBox.y + 12 };
const chuteBend: Spot = {
  x: (chuteFrom.x + chuteTo.x) / 2,
  y: Math.min(chuteFrom.y, chuteTo.y) - 26,
};
export const chuteAt = (share: number): Spot => {
  const rest = 1 - share;
  return {
    x: Math.round(
      rest * rest * chuteFrom.x +
        2 * rest * share * chuteBend.x +
        share * share * chuteTo.x,
    ),
    y: Math.round(
      rest * rest * chuteFrom.y +
        2 * rest * share * chuteBend.y +
        share * share * chuteTo.y,
    ),
  };
};

// The rocket on the woods drawn flat (after the ground, before everyone on it), with the tube and, while it loads, eggs rolling down
// the tube into it, one setting off every half a second and each taking a second and a half.
export const chuteEggs = 3;
export function rocketOnBase(
  context: CanvasRenderingContext2D,
  state: WoodsState,
  base: Base,
  camera: Spot,
): void {
  for (let step = 0; step <= 40; step += 1) {
    const at = chuteAt(step / 40);
    block(context, "#7fb8e8", at.x - camera.x, at.y - camera.y, 2, 2);
  }
  if (loading(state, base))
    for (let egg = 0; egg < chuteEggs; egg += 1) {
      const share = (((state.tick / 90 + egg / chuteEggs) % 1) + 1) % 1;
      const at = chuteAt(share);
      flatEgg(context, colour.cream, at.x - camera.x - 1, at.y - camera.y - 2);
    }
  const end = finaleShare(state);
  if (end !== null && burnAt(end).fall >= 0.5) return;
  flatRocket(
    context,
    rocketBox.x - camera.x,
    rocketBox.y - camera.y,
    rocketFill(state, base),
    state.tick,
  );
}
