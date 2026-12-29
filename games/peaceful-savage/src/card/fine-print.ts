import type { Metal } from "@frostbite/game-sdk/emblems";

import { entryOf, letters, markOfWords } from "./register.ts";
import { cardHigh, cardWide, metals, type Pen } from "./metals.ts";

// The fine print, in the strip between a card's picture and its title: the number of this copy (register.ts), and before it a seal, a rose
// of two fine lines whose petals are drawn from the number, so no two copies have the same one. After it the number again in dots, a column for
// each letter, for a page that is handed the picture to read it by.
export const strip = { h: 32, w: 540, x: 76, y: 905 } as const;
export const dots = { each: 5, x: 624, y: 909 } as const;
const mono = "ui-monospace, Menlo, Consolas, 'Courier New', monospace";

function rose(pen: Pen, number: string, x: number, y: number, r: number): void {
  const mark = markOfWords(number);
  for (const [k, thick] of [
    [0, 1.3],
    [1, 0.9],
  ] as const) {
    const roll = mark >>> (k * 12);
    const petals = 5 + (roll & 7);
    const deep = 0.2 + ((roll >> 3) & 7) * 0.035;
    const turned = ((roll >> 6) & 63) / 10;
    pen.lineWidth = thick;
    pen.beginPath();
    for (let step = 0; step <= 180; step += 1) {
      const a = (step / 180) * Math.PI * 2;
      const far = r * (1 - deep + deep * Math.cos(petals * a + turned));
      const [px, py] = [x + Math.cos(a) * far, y + Math.sin(a) * far];
      if (step === 0) pen.moveTo(px, py);
      else pen.lineTo(px, py);
    }
    pen.stroke();
  }
}

function dotted(pen: Pen, number: string): void {
  [...number.replaceAll(" ", "")].forEach((letter, k) => {
    const value = letters.indexOf(letter);
    for (let row = 0; row < 5; row += 1) {
      pen.globalAlpha = (value >> (4 - row)) & 1 ? 1 : 0.1;
      const { each, x, y } = dots;
      pen.fillRect(x + k * each, y + row * each, each - 1, each - 1);
    }
  });
  pen.globalAlpha = 1;
}

function finePrint(pen: Pen, number: string, metal: Metal): void {
  const { h, w, x, y } = strip;
  const middle = y + h / 2;
  pen.save();
  pen.strokeStyle = metals[metal].glow;
  rose(pen, number, x + h / 2, middle, h / 2 - 1);
  pen.textAlign = "left";
  pen.textBaseline = "middle";
  pen.fillStyle = "rgb(240 230 255 / 0.86)";
  let size = 21;
  const room = w - h - 14;
  do pen.font = `600 ${String(size)}px ${mono}`;
  while (pen.measureText(number).width > room && (size -= 1) > 10);
  pen.fillText(number, x + h + 14, middle + 1, room);
  pen.fillStyle = metals[metal].glow;
  dotted(pen, number);
  pen.restore();
}

// A copy of a card's front with its number on it, on a canvas kept for that. The front itself is left as it was painted.
export function registered(
  canvas: HTMLCanvasElement,
  front: HTMLCanvasElement,
  number: string,
  metal: Metal,
): HTMLCanvasElement {
  canvas.width = cardWide;
  canvas.height = cardHigh;
  const pen = canvas.getContext("2d");
  if (pen === null || entryOf(number) === null) return front;
  pen.drawImage(front, 0, 0);
  finePrint(pen, number, metal);
  return canvas;
}
