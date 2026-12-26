import type { Metal } from "@frostbite/game-sdk/emblems";

import { seeded } from "../view/seeded.ts";
import type { CardFacts } from "./facts.ts";
import { metals, type Pen, plate, plated } from "./metals.ts";
import { cardHigh, cardWide } from "./size.ts";

// What is behind the dragon on its card: a burst of light in the colours of the quest it was won in, a ring of light and sparks thrown off it; and
// the metal round the edge.
const middle = cardWide / 2;
export const stage = { h: 640, w: cardWide - 112, x: 56, y: 196 } as const;

// The light behind the dragon: the first quest's fire, or the second's neon.
const second = new Set([
  "ancient-dragon",
  "beat-defu",
  "kart-time",
  "defus-lair",
  "diesel-dragon",
  "eggs-saved",
  "first-rocket",
]);
const skies = {
  depths: ["#ffb04a", "#c23a14", "#3a0c14", "#12060c"],
  garden: ["#a8f0ff", "#4a7ae8", "#1c1a5a", "#0a0820"],
  lair: ["#ff7ad8", "#7a2ad8", "#24104a", "#0a0618"],
} as const;
const skyOf = (id: string): keyof typeof skies =>
  id === "sky-garden" ? "garden" : second.has(id) ? "lair" : "depths";

const seedOf = (id: string): number =>
  [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);

export function backdrop(pen: Pen, card: CardFacts, metal: Metal): void {
  const sky = skies[skyOf(card.id)];
  pen.fillStyle = "#0b0710";
  pen.fillRect(0, 0, cardWide, cardHigh);
  pen.save();
  plate(pen, stage.x, stage.y, stage.w, stage.h, 44);
  pen.clip();
  const [cx, cy] = [middle, stage.y + 330];
  const light = pen.createRadialGradient(cx, cy, 30, cx, cy, 620);
  sky.forEach((colour, k) => light.addColorStop(k / (sky.length - 1), colour));
  pen.fillStyle = light;
  pen.fillRect(stage.x, stage.y, stage.w, stage.h);
  // Rays bursting out from behind the dragon.
  pen.globalCompositeOperation = "lighter";
  const roll = seeded(seedOf(card.id));
  for (let k = 0; k < 34; k += 1) {
    const a = (k / 34) * Math.PI * 2 + roll() * 0.12;
    const wide = 0.022 + roll() * 0.05;
    const ray = pen.createRadialGradient(cx, cy, 60, cx, cy, 640);
    ray.addColorStop(0, "rgb(255 240 200 / 0.42)");
    ray.addColorStop(1, "rgb(255 200 120 / 0)");
    pen.fillStyle = ray;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(a - wide) * 760, cy + Math.sin(a - wide) * 760);
    pen.lineTo(cx + Math.cos(a + wide) * 760, cy + Math.sin(a + wide) * 760);
    pen.closePath();
    pen.fill();
  }
  // The ring of light, and sparks thrown off it.
  for (const [r, thick, strong] of [
    [262, 46, 0.12],
    [262, 20, 0.32],
    [262, 7, 0.95],
  ] as const) {
    pen.strokeStyle = metals[metal].glow;
    pen.globalAlpha = strong;
    pen.lineWidth = thick;
    pen.beginPath();
    pen.arc(cx, cy, r, 0, Math.PI * 2);
    pen.stroke();
  }
  for (let k = 0; k < 90; k += 1) {
    const a = roll() * Math.PI * 2;
    const far = 200 + roll() * 330;
    const size = 2 + roll() ** 3 * 13;
    const [x, y] = [cx + Math.cos(a) * far, cy + Math.sin(a) * far];
    const spark = pen.createRadialGradient(x, y, 0, x, y, size * 2.4);
    spark.addColorStop(0, "#ffffff");
    spark.addColorStop(0.3, metals[metal].glow);
    spark.addColorStop(1, "rgb(0 0 0 / 0)");
    pen.globalAlpha = 0.35 + 0.6 * roll();
    pen.fillStyle = spark;
    pen.fillRect(x - size * 3, y - size * 3, size * 6, size * 6);
  }
  pen.restore();
}

export function framed(pen: Pen, metal: Metal): void {
  const { glow } = metals[metal];
  pen.lineWidth = 30;
  pen.strokeStyle = plated(pen, metal, 0, 0, cardWide, cardHigh);
  plate(pen, 20, 20, cardWide - 40, cardHigh - 40, 54);
  pen.stroke();
  pen.lineWidth = 4;
  pen.strokeStyle = "rgb(0 0 0 / 0.55)";
  plate(pen, 37, 37, cardWide - 74, cardHigh - 74, 40);
  pen.stroke();
  pen.save();
  pen.shadowBlur = 26;
  pen.shadowColor = glow;
  pen.lineWidth = 8;
  pen.strokeStyle = plated(pen, metal, stage.x, stage.y, stage.w, stage.h);
  plate(pen, stage.x, stage.y, stage.w, stage.h, 44);
  pen.stroke();
  pen.restore();
}
