import { block } from "@frostbite/game-sdk/pixels";

import type { Spot } from "../rules/grid.ts";
import type { Base, WoodsState } from "../rules/woods/types.ts";
import {
  between,
  eggAt,
  hatchlingAt,
  hatchlingColour,
  hatchlingCount,
  rocketSpot,
  shellAt,
  smooth,
} from "./finale.ts";
import { burnAt, confettiShare } from "./finale-end.ts";
import {
  bigSprite,
  burning,
  confetti,
  getaway,
  giantAndFire,
  onScreen,
} from "./finale-draw-end.ts";
import { colour } from "./palette.ts";
import { flatEgg } from "./rocket.ts";
import { keyFor } from "./sprites.ts";
import { cameraOn, drawBase } from "./woods-base.ts";
import { tileSize } from "./woods-base-tiles.ts";

// The finale drawn flat (`finale.ts` says where everything is): the hall seen from above, the eggs and their shells and the hatchlings
// as tiny dragons in their colours, then the rest (`finale-draw-end.ts`) over them. The camera moves up to DeFu's platform for her
// getaway and back down to the giant at the end.
const hatchlingRows = [
  "....c.c.",
  "....kkkk",
  ".d.kmmek",
  "ddkmmmmk",
  ".kmwwmk.",
  "dkmwwmk.",
] as const;
const feet = ["..k..k..", "...kk..."] as const;

const hallView: Spot = {
  x: (rocketSpot.x + 1) * tileSize,
  y: (rocketSpot.y - 0.5) * tileSize,
};
const platformView: Spot = { x: (rocketSpot.x + 1) * tileSize, y: 0 };
export function finaleCamera(share: number): Spot {
  const up =
    smooth(between(share, 0.74, 0.8)) * (1 - smooth(between(share, 0.94, 1)));
  return cameraOn({
    x: hallView.x,
    y: hallView.y + (platformView.y - hallView.y) * up,
  });
}

function eggsAndHatchlings(
  context: CanvasRenderingContext2D,
  share: number,
  camera: Spot,
): void {
  for (let at = 0; at < hatchlingCount; at += 1) {
    const egg = eggAt(at, share);
    if (egg !== null) {
      const spot = onScreen(egg, camera);
      const sway = Math.round(Math.sin(egg.tilt) * egg.crack * 1.5);
      flatEgg(context, colour.cream, spot.x - 2 + sway, spot.y - 4);
      block(
        context,
        hatchlingColour(at)[0],
        spot.x - 1 + sway,
        spot.y - 2,
        1,
        1,
      );
      if (egg.crack > 0.4) {
        block(context, colour.ink, spot.x - 2 + sway, spot.y - 3, 1, 1);
        block(context, colour.ink, spot.x - 1 + sway, spot.y - 4, 1, 1);
        block(context, colour.ink, spot.x + sway, spot.y - 3, 1, 1);
      }
    }
    const shell = shellAt(at, share);
    if (shell !== null) {
      const spot = onScreen(shell, camera);
      const out = Math.round(shell.open * 6);
      const up = Math.round(Math.sin(shell.open * Math.PI) * 4);
      block(context, colour.cream, spot.x - 3 - out, spot.y - 3 - up, 2, 2);
      block(context, colour.cream, spot.x + 1 + out, spot.y - 3 - up, 2, 2);
    }
  }
  const hatchlings = Array.from(
    { length: hatchlingCount },
    (_, at) => [at, hatchlingAt(at, share)] as const,
  )
    .filter(
      (pair): pair is readonly [number, NonNullable<(typeof pair)[1]>] =>
        pair[1] !== null,
    )
    .sort(([, one], [, other]) => one.y - other.y);
  for (const [at, one] of hatchlings) {
    const spot = onScreen(one, camera);
    const [body, shade] = hatchlingColour(at);
    if (one.size < 0.75) {
      block(context, body, spot.x - 1, spot.y - 3, 3, 3);
      continue;
    }
    const key = { ...keyFor(body, shade), c: colour.cream };
    const rows = [
      ...hatchlingRows,
      feet[Math.floor(one.stride) % 2] ?? feet[0],
    ];
    bigSprite(
      context,
      rows,
      key,
      { x: spot.x - 4, y: spot.y - 7 },
      1,
      Math.sin(one.facing) < 0,
    );
  }
}

export function drawFinale(
  context: CanvasRenderingContext2D,
  state: WoodsState,
  base: Base,
  share: number,
): void {
  const camera = finaleCamera(share);
  drawBase(context, state, base, camera);
  const burn = burnAt(share);
  burning(context, burn, camera, state.tick);
  eggsAndHatchlings(context, share, camera);
  giantAndFire(context, share, camera, state.tick);
  getaway(context, share, camera);
  confetti(context, confettiShare(share), state.tick);
}
