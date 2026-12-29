import { block, sprite } from "@frostbite/game-sdk/pixels";

import type { Spot } from "../rules/grid.ts";
import type { Base, WoodsState } from "../rules/woods/types.ts";
import { defuKey, defuRows } from "./defu.ts";
import { colour } from "./palette.ts";
import { burnShare, flatRocket, packedShare, rocketFill } from "./rocket.ts";

// The rocket leaving, flat: a night sky with the sun in its corner, DeFu cheering on the castle's floor, and the rocket (packed full of
// eggs, its engine lit) lifting off and curving away to the sun, smaller as it goes, until it burns up there: the sky flashes white and
// fades back as sparks fly out.
const sun: Spot = { x: 206, y: 44 };
const smooth = (share: number): number => {
  const t = Math.min(1, Math.max(0, share));
  return t * t * (3 - 2 * t);
};

function disc(
  context: CanvasRenderingContext2D,
  fill: string,
  middle: Spot,
  radius: number,
): void {
  for (let dy = -radius; dy <= radius; dy += 1) {
    const half = Math.round(Math.sqrt(radius * radius - dy * dy));
    block(context, fill, middle.x - half, middle.y + dy, half * 2, 1);
  }
}

// The sun as a child draws it: a gold disc in an orange rim, with short rays all round that grow and shrink a little.
function sunShine(context: CanvasRenderingContext2D, tick: number): void {
  const long = 4 + (Math.floor(tick / 20) % 2);
  for (let ray = 0; ray < 8; ray += 1) {
    const angle = (ray * Math.PI) / 4;
    for (let step = 0; step < long; step += 1) {
      const reach = 17 + step;
      block(
        context,
        colour.fire,
        Math.round(sun.x + Math.cos(angle) * reach) - 1,
        Math.round(sun.y + Math.sin(angle) * reach) - 1,
        2,
        2,
      );
    }
  }
  disc(context, colour.fire, sun, 14);
  disc(context, colour.gold, sun, 12);
  disc(context, colour.fireHot, { x: sun.x - 4, y: sun.y - 4 }, 4);
}

export function liftOff(
  context: CanvasRenderingContext2D,
  state: WoodsState,
  base: Base,
  share: number,
): void {
  const sky = context.createLinearGradient(0, 0, 0, 144);
  sky.addColorStop(0, "#05021a");
  sky.addColorStop(1, "#3b1c6a");
  context.fillStyle = sky;
  context.fillRect(0, 0, 256, 144);
  for (let star = 0; star < 30; star += 1)
    block(context, colour.white, (star * 53) % 256, (star * 29) % 110, 1, 1);
  sunShine(context, state.tick);
  block(context, "#2a1840", 0, 124, 256, 20);
  sprite(context, defuRows, defuKey(true), 30, 98);
  if (share < burnShare) {
    const flying = Math.max(
      0,
      (share - packedShare) / (burnShare - packedShare),
    );
    const t = flying * flying;
    const rest = 1 - t;
    const x = rest * rest * 128 + 2 * rest * t * 128 + t * t * sun.x;
    const y = rest * rest * 108 + 2 * rest * t * 20 + t * t * sun.y;
    const size = 1 - 0.8 * t;
    context.save();
    context.translate(Math.round(x), Math.round(y));
    context.scale(size, size);
    if (share > packedShare * 0.6) {
      const long = flying > 0 ? 10 : 3;
      block(context, colour.fire, -4, 16, 8, long + (state.tick % 3) * 2);
      block(context, colour.fireHot, -2, 16, 4, Math.ceil(long / 2));
    }
    flatRocket(context, -16, -16, rocketFill(state, base), state.tick);
    context.restore();
    return;
  }
  const burnt = (share - burnShare) / 0.16;
  if (burnt <= 1) {
    context.globalAlpha = (1 - burnt) * (1 - burnt);
    block(context, "#fff4d6", 0, 0, 256, 144);
    context.globalAlpha = 1;
  }
  const out = smooth((share - burnShare) / 0.3);
  for (let bit = 0; bit < 16; bit += 1) {
    const angle = bit * 2.39996;
    const reach = 14 + out * (26 + (bit % 4) * 9);
    block(
      context,
      bit % 2 === 0 ? colour.gold : colour.fireHot,
      Math.round(sun.x + Math.cos(angle) * reach),
      Math.round(sun.y + Math.sin(angle) * reach),
      2,
      2,
    );
  }
}
