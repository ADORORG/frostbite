import type { Metal } from "@frostbite/game-sdk/emblems";

import type { HeroId } from "../rules/constants.ts";
import { noise } from "../view/palette.ts";
import type { CardFacts } from "./facts.ts";
import {
  cardHigh,
  cardWide,
  metals,
  type Pen,
  plate,
  plated,
} from "./metals.ts";

// What is behind the one on a card: the place it happened, thrown soft; light bursting from the middle; and the ancestor tree drawn in
// lines of gold, its boughs reaching round to make a ring behind the head. Round the edge, a band of maridium in the colours of whoever
// the card is of.
const middle = cardWide / 2;
export const stage = { h: 706, w: cardWide - 128, x: 64, y: 190 } as const;

const skies: Readonly<Record<HeroId | "family", readonly string[]>> = {
  ali: ["#ffd08a", "#d9572a", "#4a1c6e", "#150826"],
  family: ["#fff0b8", "#ff9a4a", "#8a2a8f", "#180a36"],
  heerah: ["#d8fff0", "#1fb8a8", "#4a1f86", "#0c0a2c"],
  kai: ["#c4ecff", "#3a7ae8", "#2a1f7a", "#080a26"],
  zora: ["#ffe0f6", "#d86ad8", "#5a2ab8", "#12082e"],
};
const weaves: Readonly<Record<HeroId | "family", readonly string[]>> = {
  ali: ["#e2682a", "#189d95", "#b8302a", "#3a1f74"],
  family: ["#e2682a", "#189d95", "#c94a86", "#2a1660"],
  heerah: ["#c94a86", "#e8962f", "#6d3fb4", "#0b5a62"],
  kai: ["#e8b23c", "#2fb1da", "#d9682a", "#132c72"],
  zora: ["#128f97", "#f0c655", "#5a2d92", "#c2571a"],
};
const seedOf = (id: string): number =>
  [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);

// The photograph of the moment, cut to fill a box.
export function cover(
  pen: Pen,
  photo: CanvasImageSource & {
    readonly height: number;
    readonly width: number;
  },
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const scale = Math.max(w / photo.width, h / photo.height);
  const [cw, ch] = [w / scale, h / scale];
  pen.drawImage(
    photo,
    (photo.width - cw) / 2,
    (photo.height - ch) / 2,
    cw,
    ch,
    x,
    y,
    w,
    h,
  );
}

// The tree in lines of light: a trunk that parts, and boughs that part again, bending round to follow a ring.
function treeOfLight(
  pen: Pen,
  cx: number,
  cy: number,
  r: number,
  glow: string,
  roll: () => number,
): void {
  // Its lines are drawn on a sheet of their own, and the sheet laid down small and soft before it is laid down sharp: one glow for all of
  // them, where a shadow under each would take the page's time.
  const sheet = document.createElement("canvas");
  sheet.width = cardWide;
  sheet.height = cy + r;
  const lines = sheet.getContext("2d");
  if (lines === null) return;
  lines.lineCap = "round";
  lines.strokeStyle = glow;
  const grow = (
    x: number,
    y: number,
    way: number,
    long: number,
    thick: number,
    left: number,
  ): void => {
    let [px, py, a] = [x, y, way];
    lines.lineWidth = thick;
    lines.beginPath();
    lines.moveTo(px, py);
    for (let k = 0; k < 6; k += 1) {
      a += (roll() - 0.5) * 0.22;
      px += (Math.cos(a) * long) / 6;
      py += (Math.sin(a) * long) / 6;
      const far = Math.hypot(px - cx, py - cy);
      if (far > r) {
        px = cx + ((px - cx) / far) * r;
        py = cy + ((py - cy) / far) * r;
      }
      lines.lineTo(px, py);
    }
    lines.stroke();
    if (left === 0) return;
    for (const lean of [-0.52, 0.5])
      grow(
        px,
        py,
        a + lean + (roll() - 0.5) * 0.3,
        long * 0.76,
        thick * 0.66,
        left - 1,
      );
  };
  for (const lean of [-0.95, -0.42, 0, 0.42, 0.95])
    grow(cx, cy + r * 0.62, -Math.PI / 2 + lean, r * 0.46, 9, 5);
  const soft = document.createElement("canvas");
  soft.width = Math.round(sheet.width / 9);
  soft.height = Math.round(sheet.height / 9);
  soft.getContext("2d")?.drawImage(sheet, 0, 0, soft.width, soft.height);
  pen.save();
  pen.strokeStyle = glow;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(soft, 0, 0, sheet.width, sheet.height);
  pen.globalAlpha = 0.85;
  pen.drawImage(sheet, 0, 0);
  for (const [grown, thick, strong] of [
    [r + 8, 40, 0.12],
    [r + 8, 16, 0.32],
    [r + 8, 6, 0.95],
    [r + 30, 2, 0.7],
  ] as const) {
    pen.globalAlpha = strong;
    pen.lineWidth = thick;
    pen.beginPath();
    pen.arc(cx, cy, grown, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.restore();
}

export function backdrop(
  pen: Pen,
  card: CardFacts,
  metal: Metal,
  photo: HTMLCanvasElement,
): void {
  const who = card.hero ?? "family";
  const sky = skies[who];
  pen.save();
  plate(pen, stage.x, stage.y, stage.w, stage.h, 40);
  pen.clip();
  if (card.hero === null) {
    // The whole family: the photograph is the picture, only darkened a little at its edges.
    cover(pen, photo, stage.x, stage.y, stage.w, stage.h);
    const edge = pen.createRadialGradient(
      middle,
      stage.y + stage.h * 0.46,
      240,
      middle,
      stage.y + stage.h * 0.46,
      620,
    );
    edge.addColorStop(0, "rgb(10 4 24 / 0)");
    edge.addColorStop(1, "rgb(10 4 24 / 0.72)");
    pen.fillStyle = edge;
    pen.fillRect(stage.x, stage.y, stage.w, stage.h);
    pen.restore();
    return;
  }
  const [cx, cy] = [middle, stage.y + 318];
  // Where it happened, small and then large again, which softens it as a long lens does.
  const soft = document.createElement("canvas");
  soft.width = 44;
  soft.height = 34;
  const small = soft.getContext("2d");
  if (small !== null) cover(small, photo, 0, 0, soft.width, soft.height);
  pen.imageSmoothingEnabled = true;
  cover(pen, soft, stage.x, stage.y, stage.w, stage.h);
  const light = pen.createRadialGradient(cx, cy, 20, cx, cy, 640);
  sky.forEach((colour, k) => {
    light.addColorStop(k / (sky.length - 1), colour);
  });
  pen.globalAlpha = 0.8;
  pen.fillStyle = light;
  pen.fillRect(stage.x, stage.y, stage.w, stage.h);
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = "lighter";
  const roll = noise(seedOf(card.words.id));
  // Rays.
  for (let k = 0; k < 30; k += 1) {
    const a = (k / 30) * Math.PI * 2 + roll() * 0.14;
    const wide = 0.018 + roll() * 0.05;
    const ray = pen.createRadialGradient(cx, cy, 60, cx, cy, 660);
    ray.addColorStop(0, "rgb(255 236 190 / 0.34)");
    ray.addColorStop(1, "rgb(255 190 120 / 0)");
    pen.fillStyle = ray;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(a - wide) * 780, cy + Math.sin(a - wide) * 780);
    pen.lineTo(cx + Math.cos(a + wide) * 780, cy + Math.sin(a + wide) * 780);
    pen.closePath();
    pen.fill();
  }
  treeOfLight(pen, cx, cy, 286, metals[metal].glow, roll);
  // Stars, thrown out from it.
  for (let k = 0; k < 110; k += 1) {
    const a = roll() * Math.PI * 2;
    const far = 150 + roll() * 420;
    const size = 1.5 + roll() ** 3 * 12;
    const [x, y] = [cx + Math.cos(a) * far, cy + Math.sin(a) * far];
    const spark = pen.createRadialGradient(x, y, 0, x, y, size * 2.4);
    spark.addColorStop(0, "#ffffff");
    spark.addColorStop(0.3, k % 3 === 0 ? "#c8a0ff" : metals[metal].glow);
    spark.addColorStop(1, "rgb(0 0 0 / 0)");
    pen.globalAlpha = 0.3 + 0.6 * roll();
    pen.fillStyle = spark;
    pen.fillRect(x - size * 3, y - size * 3, size * 6, size * 6);
  }
  pen.restore();
}

// The card itself, before anything is on it: deep night, and round its edge a band of woven triangles, every line of it gold.
export function ground(pen: Pen, card: CardFacts): void {
  const weave = weaves[card.hero ?? "family"];
  const night = pen.createLinearGradient(0, 0, 0, cardHigh);
  night.addColorStop(0, "#1a0f3a");
  night.addColorStop(0.55, "#120a2a");
  night.addColorStop(1, "#0a0618");
  pen.fillStyle = night;
  pen.fillRect(0, 0, cardWide, cardHigh);
  const [deep, step] = [34, 40];
  pen.save();
  pen.lineWidth = 2.5;
  pen.strokeStyle = "#e9b44a";
  const row = (long: number): void => {
    const count = Math.round(long / step);
    const wide = long / count;
    for (let k = 0; k < count; k += 1) {
      pen.fillStyle = weave[k % 3] ?? "#e2682a";
      pen.beginPath();
      pen.moveTo(k * wide, deep);
      pen.lineTo((k + 0.5) * wide, 2);
      pen.lineTo((k + 1) * wide, deep);
      pen.closePath();
      pen.fill();
      pen.stroke();
      pen.fillStyle = weave[(k + 1) % 3] ?? "#189d95";
      pen.beginPath();
      pen.moveTo((k + 0.27) * wide, deep);
      pen.lineTo((k + 0.5) * wide, deep * 0.52);
      pen.lineTo((k + 0.73) * wide, deep);
      pen.closePath();
      pen.fill();
      pen.stroke();
    }
  };
  const [w, h, off] = [cardWide - 48, cardHigh - 48, 24];
  for (const [x, y, turn, long] of [
    [off, off, 0, w],
    [off + w, off, Math.PI / 2, h],
    [off + w, off + h, Math.PI, w],
    [off, off + h, -Math.PI / 2, h],
  ] as const) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.fillStyle = weave[3] ?? "#3a1f74";
    pen.fillRect(0, 0, long, deep);
    row(long);
    pen.restore();
  }
  pen.restore();
}

// The metal: round the outside, between the band and the card, and round the picture.
export function framed(pen: Pen, metal: Metal): void {
  pen.lineWidth = 24;
  pen.strokeStyle = plated(pen, metal, 0, 0, cardWide, cardHigh);
  plate(pen, 12, 12, cardWide - 24, cardHigh - 24, 48);
  pen.stroke();
  pen.lineWidth = 6;
  pen.strokeStyle = plated(pen, "gold", cardWide, 0, -cardWide, cardHigh);
  pen.strokeRect(60, 60, cardWide - 120, cardHigh - 120);
  pen.save();
  pen.shadowBlur = 26;
  pen.shadowColor = metals[metal].glow;
  pen.lineWidth = 8;
  pen.strokeStyle = plated(pen, metal, stage.x, stage.y, stage.w, stage.h);
  plate(pen, stage.x + 8, stage.y, stage.w - 16, stage.h, 40);
  pen.stroke();
  pen.restore();
}
