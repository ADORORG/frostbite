import { block } from "@frostbite/game-sdk/pixels";

import type { Spot } from "../rules/grid.ts";
import { defuKey, defuRows } from "./defu.ts";
import { getawayAt, giantAt, type Burn } from "./finale-end.ts";
import { giantSpot, mergeGlow, rocketSpot, type Place } from "./finale.ts";
import { spriteScaled } from "./kit-sprites.ts";
import { colour } from "./palette.ts";
import { rocketBox } from "./rocket.ts";
import { glitchyFront, glitchySide, keyFor } from "./sprites.ts";
import { tileSize } from "./woods-base-tiles.ts";

// The finale's second half drawn flat (`finale-draw.ts` draws its first and puts it together): the glow the hatchlings merge into, the
// giant dragon three times Glitchy's size and its fire, the rocket charred and aflame and then lying toppled in its smoke, DeFu's tiger
// dragon (Glitchy's shape in orange, striped) carrying her off, and confetti at the end.
export const giantKey: Readonly<Record<string, string>> = {
  ...keyFor("#7a5cff", "#4b34b8"),
  c: colour.gold,
  l: colour.pink,
  p: colour.gold,
  w: colour.cream,
};
// The tiger dragon: Glitchy's side-on shape in orange, with stripes slanting across its coat.
export const tigerKey: Readonly<Record<string, string>> = {
  ...keyFor("#ff8c1a", "#c45c00"),
  b: "#ffb347",
  l: "#ffb347",
  p: "#2a160a",
  s: "#2a160a",
  w: "#fff3e0",
};
export const tigerRows: readonly string[] = glitchySide.stand.map((row, line) =>
  [...row]
    .map((cell, at) => (cell === "m" && (at + line) % 5 === 0 ? "s" : cell))
    .join(""),
);

// A picture of rows of text, each pixel `scale` pixels square, flipped left to right when `flip`.
export const bigSprite = (
  context: CanvasRenderingContext2D,
  rows: readonly string[],
  key: Readonly<Record<string, string>>,
  where: Spot,
  scale: number,
  flip = false,
): void =>
  spriteScaled(
    context,
    flip ? rows.map((row) => [...row].reverse().join("")) : rows,
    key,
    where.x,
    where.y,
    scale,
  );

// Where a place of the hall is on the screen: its spot on the floor, raised by its lift.
export const onScreen = (place: Place, camera: Spot): Spot => ({
  x: Math.round(place.x * tileSize - camera.x),
  y: Math.round((place.y - place.lift) * tileSize - camera.y),
});

// A round blob of colour, as rows of pixels.
function disc(
  context: CanvasRenderingContext2D,
  fill: string,
  middle: Spot,
  radius: number,
): void {
  for (let row = -radius; row <= radius; row += 1) {
    const half = Math.round(Math.sqrt(radius * radius - row * row));
    block(context, fill, middle.x - half, middle.y + row, half * 2 + 1, 1);
  }
}

export function giantAndFire(
  context: CanvasRenderingContext2D,
  share: number,
  camera: Spot,
  tick: number,
): void {
  const feetAt = onScreen(giantSpot, camera);
  const glowing = mergeGlow(share);
  if (glowing > 0) {
    disc(
      context,
      colour.pink,
      { x: feetAt.x, y: feetAt.y - 18 },
      Math.round(4 + glowing * 18),
    );
    disc(
      context,
      colour.gold,
      { x: feetAt.x, y: feetAt.y - 18 },
      Math.round(2 + glowing * 10),
    );
  }
  const giant = giantAt(share);
  if (giant === null) return;
  const scale = 1 + Math.round(giant.grown * 2);
  const front = Math.abs(giant.facing) < 0.6;
  const rows = front
    ? glitchyFront
    : giant.breath > 0
      ? glitchySide.breathe
      : glitchySide.stand;
  const top = { x: feetAt.x - 8 * scale, y: feetAt.y - 16 * scale + 2 };
  bigSprite(context, rows, giantKey, top, scale, !front);
  if (giant.breath <= 0) return;
  const mouth = { x: top.x + 2 * scale, y: top.y + Math.round(7.5 * scale) };
  const target = onScreen({ ...rocketSpot, lift: 0.4 }, camera);
  const fills = [colour.fire, colour.fireHot, colour.berry];
  for (let at = 0; at < 24; at += 1) {
    const along = ((((tick / 60) * 2.2 + at / 24) % 1) + 1) % 1;
    const wobble = Math.round(Math.sin(tick / 4 + at * 1.7) * 4 * along);
    const size = Math.round((2 + along * 5) * giant.breath);
    block(
      context,
      fills[at % fills.length] ?? colour.fire,
      mouth.x + (target.x - mouth.x) * along - size / 2,
      mouth.y + (target.y - mouth.y) * along + wobble - size / 2,
      size,
      size,
    );
  }
}

// The rocket charred and aflame where it stands, or lying toppled on its side, then smoking.
export function burning(
  context: CanvasRenderingContext2D,
  burn: Burn,
  camera: Spot,
  tick: number,
): void {
  const x = rocketBox.x - camera.x;
  const y = rocketBox.y - camera.y;
  if (burn.fall < 0.5) {
    context.globalAlpha = burn.char * 0.65;
    block(context, "#1a1414", x + 8, y + 2, 16, 26);
    block(context, "#1a1414", x + 4, y + 20, 24, 10);
    context.globalAlpha = 1;
  } else {
    block(context, "#3a3048", x - 4, y + 18, 30, 11);
    block(context, "#1a1414", x - 2, y + 20, 26, 7);
    block(context, "#6a2030", x - 9, y + 20, 6, 7);
    block(context, "#6a2030", x + 24, y + 14, 4, 6);
    block(context, "#6a2030", x + 24, y + 27, 4, 5);
  }
  const fills = [colour.fire, colour.fireHot, colour.berry];
  const flames = Math.round(burn.flames * 10);
  for (let at = 0; at < flames; at += 1) {
    const flicker = Math.floor(tick / 5 + at) % 3;
    block(
      context,
      fills[(at + flicker) % fills.length] ?? colour.fire,
      x + 4 + ((at * 7) % 22),
      y +
        (burn.fall < 0.5 ? 4 + ((at * 11) % 20) : 12 + ((at * 5) % 10)) -
        flicker * 2,
      3 + (at % 2),
      4 + flicker,
    );
  }
  if (burn.smoke <= 0) return;
  for (let at = 0; at < 6; at += 1) {
    const rise = ((tick * 0.4 + at * 9) % 40) * burn.smoke;
    disc(
      context,
      at % 2 === 0 ? colour.cloud : colour.cloudDark,
      {
        x: x + 12 + Math.round(Math.sin(tick / 30 + at) * 6),
        y: y + 14 - Math.round(rise),
      },
      2 + (at % 3),
    );
  }
}

export function getaway(
  context: CanvasRenderingContext2D,
  share: number,
  camera: Spot,
): void {
  const { defu: her, tiger } = getawayAt(share);
  if (tiger !== null) {
    const spot = onScreen(tiger, camera);
    bigSprite(
      context,
      tigerRows,
      tigerKey,
      { x: spot.x - 16, y: spot.y - 30 },
      2,
      Math.sin(tiger.facing) < 0,
    );
  }
  if (her === null || share < 0.81) return;
  const spot = onScreen(her, camera);
  if (her.riding)
    bigSprite(
      context,
      defuRows.slice(0, 18),
      defuKey(false),
      { x: spot.x - 8, y: spot.y - 30 },
      1,
    );
  else
    bigSprite(
      context,
      defuRows,
      defuKey(false),
      { x: spot.x - 8, y: spot.y - 20 },
      1,
    );
}

export function confetti(
  context: CanvasRenderingContext2D,
  share: number | null,
  tick: number,
): void {
  if (share === null) return;
  const fills = [
    colour.gold,
    colour.mint,
    colour.pink,
    colour.cyan,
    colour.lavender,
  ];
  for (let bit = 0; bit < 40; bit += 1) {
    const x = (bit * 67 + tick * ((bit % 3) + 1)) % 256;
    const y = (bit * 23 + tick * ((bit % 4) + 1)) % 144;
    block(context, fills[bit % fills.length] ?? colour.gold, x, y, 2, 2);
  }
}
