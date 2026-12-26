import { creditLines } from "./credit.ts";
import type { CardFacts } from "./facts.ts";
import { cardWords, isUltimate, lineOf } from "../script/cards.ts";
import { dragonOf } from "../view/dragons/catalog.ts";
import { seeded } from "../view/seeded.ts";
import {
  fitted,
  heavy,
  named,
  numbers,
  plain,
  playPill,
  wrapped,
} from "./front.ts";
import { markOf } from "./marks.ts";
import { type Pen, plate, plated } from "./metals.ts";
import { cardHigh, cardWide } from "./size.ts";

// The grandest cards there are: one for each quest finished, to show everybody. No little window for this one: the dragon stands as big as the
// card, out of a burst of every colour, a crown over it, between two wreaths of gold; a ribbon says which quest was won, and the dragon's
// title is written across in light.
const [cx, cy] = [cardWide / 2, 560];
const skies = {
  "quest-one": ["#fff1b8", "#ffa63a", "#d4342a", "#4a0f3a", "#0b0614"],
  "quest-two": ["#e8fbff", "#5ae0ff", "#8a3aff", "#3a0f6a", "#08051a"],
} as const;
const wheel = [
  "#ff5a7a",
  "#ffb23a",
  "#fff27a",
  "#6affa0",
  "#5ae0ff",
  "#a87aff",
];

export function burst(pen: Pen, sky: readonly string[], seed: number): void {
  const light = pen.createRadialGradient(cx, cy, 40, cx, cy, 980);
  sky.forEach((colour, k) => light.addColorStop(k / (sky.length - 1), colour));
  pen.fillStyle = light;
  pen.fillRect(0, 0, cardWide, cardHigh);
  const roll = seeded(seed);
  pen.save();
  pen.globalCompositeOperation = "lighter";
  for (let k = 0; k < 48; k += 1) {
    const a = (k / 48) * Math.PI * 2;
    const wide = 0.03 + roll() * 0.035;
    const ray = pen.createRadialGradient(cx, cy, 120, cx, cy, 1_050);
    ray.addColorStop(0, `${wheel[k % wheel.length] ?? "#ffffff"}77`);
    ray.addColorStop(1, `${wheel[k % wheel.length] ?? "#ffffff"}00`);
    pen.fillStyle = ray;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(
      cx + Math.cos(a - wide) * 1_200,
      cy + Math.sin(a - wide) * 1_200,
    );
    pen.lineTo(
      cx + Math.cos(a + wide) * 1_200,
      cy + Math.sin(a + wide) * 1_200,
    );
    pen.closePath();
    pen.fill();
  }
  // Rings of light, a colour each.
  wheel.forEach((colour, k) => {
    pen.strokeStyle = colour;
    pen.globalAlpha = 0.55;
    pen.lineWidth = 5;
    pen.beginPath();
    pen.arc(cx, cy, 300 + k * 13, 0, Math.PI * 2);
    pen.stroke();
  });
  // Stars with four points, near and far.
  for (let k = 0; k < 130; k += 1) {
    const [x, y] = [roll() * cardWide, 190 + roll() * 800];
    const size = 3 + roll() ** 4 * 34;
    pen.globalAlpha = 0.4 + 0.6 * roll();
    pen.fillStyle =
      k % 3 === 0 ? (wheel[k % wheel.length] ?? "#ffffff") : "#ffffff";
    pen.beginPath();
    for (let j = 0; j < 8; j += 1) {
      const a = (j * Math.PI) / 4;
      const r = j % 2 === 0 ? size : size * 0.16;
      pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    pen.closePath();
    pen.fill();
  }
  pen.restore();
}

// A wreath of gold leaves up one side.
function wreath(pen: Pen, side: 1 | -1): void {
  pen.save();
  const leaf = pen.createLinearGradient(0, 300, 0, 960);
  leaf.addColorStop(0, "#ffe27a");
  leaf.addColorStop(0.5, "#f0a31e");
  leaf.addColorStop(1, "#a85a08");
  pen.fillStyle = leaf;
  pen.shadowBlur = 14;
  pen.shadowColor = "#3a1a00";
  for (let k = 0; k < 13; k += 1) {
    const a = Math.PI / 2 + side * (0.42 + k * 0.155);
    for (const turn of [0.62, -0.5]) {
      pen.save();
      pen.translate(cx + Math.cos(a) * 404, cy + Math.sin(a) * 404);
      pen.rotate(a + side * (Math.PI / 2) + turn * side);
      const long = 62 - k * 1.9;
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.quadraticCurveTo(long * 0.5, -long * 0.34, long, 0);
      pen.quadraticCurveTo(long * 0.5, long * 0.34, 0, 0);
      pen.fill();
      pen.restore();
    }
  }
  pen.restore();
}

function crown(pen: Pen, id: string): void {
  const [d, stroked] = markOf(id === "quest-one" ? "quest-two" : id);
  pen.save();
  pen.translate(cx - 62, 186);
  pen.scale(1.24, 1.24);
  pen.shadowBlur = 40;
  pen.shadowColor = "#ffd24a";
  const shape = new Path2D(d);
  pen.fillStyle = plated(pen, "gold", 0, 0, 100, 100);
  pen.strokeStyle = pen.fillStyle;
  pen.lineWidth = 7;
  if (stroked) pen.stroke(shape);
  else pen.fill(shape, "evenodd");
  pen.restore();
}

export function ribbon(pen: Pen, words: string, y: number, half = 372): void {
  const h = 74;
  pen.save();
  pen.shadowBlur = 24;
  pen.shadowColor = "rgb(0 0 0 / 0.7)";
  pen.fillStyle = "#7a1030";
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(cx + side * (half - 40), y + 18);
    pen.lineTo(cx + side * (half + 74), y + 18);
    pen.lineTo(cx + side * (half + 40), y + 18 + h / 2);
    pen.lineTo(cx + side * (half + 74), y + 18 + h);
    pen.lineTo(cx + side * (half - 40), y + 18 + h);
    pen.closePath();
    pen.fill();
  }
  const cloth = pen.createLinearGradient(0, y, 0, y + h);
  cloth.addColorStop(0, "#ff5a7a");
  cloth.addColorStop(0.5, "#e0204a");
  cloth.addColorStop(1, "#a01034");
  pen.fillStyle = cloth;
  plate(pen, cx - half, y, half * 2, h, 10);
  pen.fill();
  pen.restore();
  pen.lineWidth = 5;
  pen.strokeStyle = plated(pen, "gold", cx - half, y, half * 2, h);
  plate(pen, cx - half + 8, y + 7, half * 2 - 16, h - 14, 6);
  pen.stroke();
  pen.fillStyle = "#fff6d8";
  fitted(pen, words.toUpperCase(), cx, y + 51, half * 2 - 70, 42, heavy);
}

export function paintUltimate(
  pen: Pen,
  card: CardFacts,
  title: string,
  figure: CanvasImageSource | null,
): void {
  const id = isUltimate(card.id) ? card.id : "quest-one";
  burst(pen, skies[id], id === "quest-one" ? 17 : 41);
  wreath(pen, 1);
  wreath(pen, -1);
  if (figure !== null) {
    pen.save();
    pen.shadowBlur = 60;
    pen.shadowColor = "rgb(20 4 30 / 0.75)";
    pen.shadowOffsetY = 20;
    pen.drawImage(figure, cx - 400, 176, 800, 800);
    pen.restore();
  }
  crown(pen, id);
  // Dark behind the words, so they are read.
  const foot = pen.createLinearGradient(0, 850, 0, 1_010);
  foot.addColorStop(0, "rgb(8 4 16 / 0)");
  foot.addColorStop(1, "rgb(8 4 16 / 0.93)");
  pen.fillStyle = foot;
  pen.fillRect(0, 850, cardWide, cardHigh - 850);
  const head = pen.createLinearGradient(0, 40, 0, 230);
  head.addColorStop(0, "rgb(8 4 16 / 0.85)");
  head.addColorStop(1, "rgb(8 4 16 / 0)");
  pen.fillStyle = head;
  pen.fillRect(0, 0, cardWide, 230);
  named(pen);
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  // (Its seal goes between the ribbon and the title: `seal/plate.ts`.)
  ribbon(pen, cardWords.ultimate[id], 824);
  // Its title, in every colour.
  const shine = pen.createLinearGradient(100, 0, cardWide - 100, 0);
  ["#ffe9a0", "#ff9ad0", "#9ae8ff", "#b8ffb0", "#ffe9a0"].forEach((colour, k) =>
    shine.addColorStop(k / 4, colour),
  );
  pen.save();
  pen.shadowBlur = 30;
  pen.shadowColor = "#ff7ad8";
  pen.fillStyle = shine;
  fitted(pen, title.toUpperCase(), cx, 1_014, cardWide - 130, 68, heavy);
  pen.restore();
  pen.fillStyle = "#ffe9c8";
  pen.font = `italic 700 29px ${plain}`;
  const line = `${dragonOf(card.dragon).name}: “${lineOf(card.id)}”`;
  wrapped((text) => pen.measureText(text).width, line, cardWide - 150)
    .slice(0, 2)
    .forEach((part, k) => pen.fillText(part, cx, 1_056 + k * 35));
  numbers(pen, card, "iris");
  playPill(pen);
  creditLines(pen, card.dragon, cx, 1_338, plain);
  // Two frames, gold in every colour.
  pen.lineWidth = 34;
  pen.strokeStyle = plated(pen, "iris", 0, 0, cardWide, cardHigh);
  plate(pen, 17, 17, cardWide - 34, cardHigh - 34, 56);
  pen.stroke();
  pen.lineWidth = 9;
  pen.strokeStyle = plated(pen, "gold", cardWide, 0, -cardWide, cardHigh);
  plate(pen, 40, 40, cardWide - 80, cardHigh - 80, 38);
  pen.stroke();
}
