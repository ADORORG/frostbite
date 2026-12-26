import type { HeroId } from "../../rules/constants.ts";
import { photoBacks } from "../../script/photos.ts";
import type { PhotoFind } from "../../script/finds.ts";
import { ground, paintBack, paintFront } from "../deck/painting.ts";
import { sheetOf } from "./leaves.ts";

// The pictures laid on what is held up close: a card of the deck, front and back, and what is written on the backs of the photographs.
export const promptFront = (index: number): HTMLCanvasElement | null =>
  sheetOf(720, 1020, (pen) => {
    paintFront(pen, index);
  });

export const deckBack = (): HTMLCanvasElement | null =>
  sheetOf(720, 1020, (pen) => {
    paintBack(pen);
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
