import { type CardId, isCard, isUltimate } from "../script/cards.ts";
import type { CardFacts } from "./facts.ts";
import { paintFinal } from "./final.ts";
import { backArt, paintBack } from "./back.ts";
import { paintFront } from "./front.ts";
import type { Pen } from "./metals.ts";
import { cardHigh, cardWide } from "./size.ts";
import { paintUltimate } from "./ultimate.ts";

// The cards' pictures, each drawn once and kept: by the page to show and to share, and by the view to hold up.
export type CardFace = `card:${CardId}`;
export const faceOf = (id: CardId): CardFace => `card:${id}`;
export const isFace = (find: string): find is CardFace =>
  find.startsWith("card:") && isCard(find.slice(5));
export const idOf = (face: CardFace): CardId => {
  const id = face.slice(5);
  if (!isCard(id)) throw new Error(`there is no card ${id}`);
  return id;
};

// Only the last few: each is some five megabytes.
const drawnKept = 4;
const drawn = new Map<string, HTMLCanvasElement>();
let back: HTMLCanvasElement | null = null;

function sheet(paint: (pen: Pen) => void): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = cardWide;
  canvas.height = cardHigh;
  const pen = canvas.getContext("2d");
  if (pen === null) return null;
  paint(pen);
  return canvas;
}

// (Kept once its picture has been read; until then there is a plain one.)
export function cardBack(): HTMLCanvasElement | null {
  if (back !== null) return back;
  const picture = backArt();
  const made = sheet((pen) => paintBack(pen, picture));
  if (picture !== null) back = made;
  return made;
}
export const cardFront = (face: string): HTMLCanvasElement | null =>
  drawn.get(face) ?? null;

// A card won again: its picture is to be drawn afresh.
export const forgetCard = (id: CardId): void => void drawn.delete(faceOf(id));

export function drawCard(
  card: CardFacts,
  title: string,
  figure: ImageData | null,
  number: readonly [number, number],
): HTMLCanvasElement | null {
  let dragon: HTMLCanvasElement | null = null;
  if (figure !== null) {
    dragon = document.createElement("canvas");
    dragon.width = figure.width;
    dragon.height = figure.height;
    dragon.getContext("2d")?.putImageData(figure, 0, 0);
  }
  const canvas = sheet((pen) => {
    if (isUltimate(card.id)) paintUltimate(pen, card, title, dragon);
    else if (card.parts === undefined)
      paintFront(pen, card, title, dragon, number);
    else paintFinal(pen, card, card.parts, dragon);
  });
  if (canvas === null) return null;
  forgetCard(card.id);
  for (const oldest of [...drawn.keys()].slice(0, 1 - drawnKept))
    drawn.delete(oldest);
  drawn.set(faceOf(card.id), canvas);
  return canvas;
}
