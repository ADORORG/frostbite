import type { HeroId } from "../../rules/constants.ts";
import { deckWords, promptCards, type Suit } from "../../script/deck.ts";
import { photoBacks } from "../../script/photos.ts";
import type { PhotoFind } from "../../script/finds.ts";
import { sheetOf } from "./leaves.ts";

// What is printed on the deck's cards, and written on the backs of the photographs.
const suits: Readonly<
  Record<Suit, { readonly deep: string; readonly light: string }>
> = {
  deep: { deep: "#23104f", light: "#7a5ad0" },
  light: { deep: "#8a3b12", light: "#f3a63c" },
  see: { deep: "#0e4a54", light: "#46c9bb" },
};

const serif = 'Georgia, "Times New Roman", serif';

// Lines of `text` no wider than there is room for.
function lines(
  pen: CanvasRenderingContext2D,
  text: string,
  wide: number,
): string[] {
  const out: string[] = [];
  for (const word of text.split(" ")) {
    const last = out[out.length - 1];
    if (last !== undefined && pen.measureText(`${last} ${word}`).width <= wide)
      out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

// The sign of each suit, drawn in one line of gold: a leaping spiral, two eyes that meet, and a wave going down.
function sign(
  pen: CanvasRenderingContext2D,
  suit: Suit,
  x: number,
  y: number,
  size: number,
): void {
  pen.beginPath();
  if (suit === "light")
    for (let a = 0; a < 15; a += 0.12) {
      const r = (size * a) / 15;
      const [px, py] = [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.86];
      if (a === 0) pen.moveTo(px, py);
      else pen.lineTo(px, py);
    }
  else if (suit === "see")
    for (const side of [-1, 1]) {
      const cx = x + side * size * 0.5;
      pen.moveTo(cx - size * 0.5, y);
      pen.quadraticCurveTo(cx, y - size * 0.62, cx + size * 0.5, y);
      pen.quadraticCurveTo(cx, y + size * 0.62, cx - size * 0.5, y);
      pen.moveTo(cx + size * 0.17, y);
      pen.arc(cx, y, size * 0.17, 0, Math.PI * 2);
    }
  else
    for (let row = 0; row < 4; row += 1) {
      const half = size * (1 - row * 0.2);
      for (let t = -1; t <= 1; t += 0.05) {
        const px = x + t * half;
        const py =
          y - size * 0.6 + row * size * 0.42 + Math.sin(t * 6) * size * 0.1;
        if (t === -1) pen.moveTo(px, py);
        else pen.lineTo(px, py);
      }
    }
  pen.stroke();
}

function ground(
  pen: CanvasRenderingContext2D,
  wide: number,
  high: number,
  from: string,
  to: string,
): void {
  const fill = pen.createLinearGradient(0, 0, wide * 0.4, high);
  fill.addColorStop(0, from);
  fill.addColorStop(1, to);
  pen.fillStyle = fill;
  pen.fillRect(0, 0, wide, high);
}

// The woven border every card has: steps and diamonds, as in the jackets.
function border(
  pen: CanvasRenderingContext2D,
  wide: number,
  high: number,
): void {
  pen.lineWidth = 3;
  pen.strokeRect(26, 26, wide - 52, high - 52);
  pen.lineWidth = 2;
  pen.strokeRect(58, 58, wide - 116, high - 116);
  const step = 22;
  pen.beginPath();
  const run = (
    count: number,
    at: (k: number) => readonly [number, number],
  ): void => {
    for (let k = 0; k <= count; k += 1) {
      const [x, y] = at(k);
      if (k === 0) pen.moveTo(x, y);
      else pen.lineTo(x, y);
    }
  };
  const across = Math.floor((wide - 60) / step);
  const down = Math.floor((high - 60) / step);
  for (const y of [42, high - 42])
    run(across, (k) => [
      30 + (k * (wide - 60)) / across,
      y + (k % 2 === 0 ? -9 : 9),
    ]);
  for (const x of [42, wide - 42])
    run(down, (k) => [
      x + (k % 2 === 0 ? -9 : 9),
      30 + (k * (high - 60)) / down,
    ]);
  pen.stroke();
}

export const promptFront = (index: number): HTMLCanvasElement | null =>
  sheetOf(720, 1020, (pen) => {
    const card = promptCards[index];
    if (card === undefined) return;
    const { deep, light } = suits[card.suit];
    ground(pen, 720, 1020, light, deep);
    pen.strokeStyle = "#ffe2a0";
    pen.fillStyle = "#fff6e0";
    border(pen, 720, 1020);
    pen.lineWidth = 6;
    pen.lineCap = "round";
    sign(pen, card.suit, 360, 250, 92);
    pen.textAlign = "center";
    pen.font = `600 30px ${serif}`;
    pen.fillStyle = "#ffe2a0";
    pen.fillText(deckWords.suits[card.suit].toUpperCase(), 360, 424);
    pen.fillStyle = "#fff6e0";
    pen.font = `700 62px ${serif}`;
    pen.fillText(card.title, 360, 500);
    pen.font = `400 43px ${serif}`;
    lines(pen, card.ask, 540).forEach((line, k) => {
      pen.fillText(line, 360, 584 + k * 56);
    });
  });

export const deckBack = (): HTMLCanvasElement | null =>
  sheetOf(720, 1020, (pen) => {
    ground(pen, 720, 1020, "#3a1c74", "#120a34");
    pen.strokeStyle = "#ffcf6a";
    border(pen, 720, 1020);
    pen.translate(360, 510);
    pen.lineWidth = 4;
    // A tree of light whose roots mirror its boughs.
    for (const way of [1, -1])
      for (let k = -3; k <= 3; k += 1) {
        pen.beginPath();
        pen.moveTo(0, 0);
        pen.bezierCurveTo(
          0,
          -way * 150,
          k * 52,
          -way * 130,
          k * 62,
          -way * (300 - Math.abs(k) * 34),
        );
        pen.stroke();
        pen.beginPath();
        pen.arc(
          k * 62,
          -way * (300 - Math.abs(k) * 34),
          way > 0 ? 13 : 6,
          0,
          Math.PI * 2,
        );
        pen.stroke();
      }
    pen.beginPath();
    pen.arc(0, 0, 40, 0, Math.PI * 2);
    pen.fillStyle = "#ffcf6a";
    pen.fill();
  });

// Who wrote on the back of a photograph writes in their own hand's colour.
const inks: Readonly<Record<PhotoFind, readonly [HeroId, string]>> = {
  photo0: ["heerah", "#3c1a4e"],
  photo1: ["ali", "#1d2c4a"],
  photo2: ["heerah", "#3c1a4e"],
  photo3: ["zora", "#7a1f52"],
  photo4: ["kai", "#174a3c"],
};

export const photoBack = (photo: PhotoFind): HTMLCanvasElement | null =>
  sheetOf(820, 640, (pen) => {
    ground(pen, 820, 640, "#c9a271", "#a97f50");
    // Creases, and tape at the corners.
    pen.strokeStyle = "rgb(90 58 28 / 0.35)";
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(0, 210);
    pen.lineTo(820, 196);
    pen.moveTo(300, 0);
    pen.lineTo(316, 640);
    pen.stroke();
    pen.fillStyle = "rgb(236 214 170 / 0.75)";
    for (const [x, y] of [
      [0, 0],
      [700, 0],
      [0, 580],
      [700, 580],
    ] as const)
      pen.fillRect(x, y, 120, 60);
    pen.save();
    pen.translate(410, 250);
    pen.rotate(-0.045);
    pen.textAlign = "center";
    pen.fillStyle = inks[photo][1];
    pen.font = 'italic 54px "Segoe Print", "Bradley Hand", Georgia, cursive';
    photoBacks[photo].forEach((line, k) => {
      pen.fillText(line, 0, k * 86);
    });
    pen.restore();
  });
