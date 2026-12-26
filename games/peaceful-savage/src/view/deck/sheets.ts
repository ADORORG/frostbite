import { type CanvasTexture, NoColorSpace, type Texture } from "three";

import { promptCards } from "../../script/deck.ts";
import { pictureOf, sheetOf } from "../close-up/leaves.ts";
import {
  boxSheet,
  colours,
  type Inks,
  paintBack,
  paintBox,
  paintFront,
  paintRunner,
} from "./painting.ts";

// The deck's printing, each sheet made once and used wherever the deck is seen: in colour, and again to say how rough each part is and
// whether it is metal (green and blue, as the graphics read them), so that what is pressed in gold foil shines and the card round it does not.
export interface Printed {
  readonly map: Texture | null;
  readonly shine: Texture | null;
}

const card = "rgb(0 148 0)";
const foil: Inks = { gold: () => "rgb(0 74 255)", plain: () => card };

const sheet = (
  wide: number,
  high: number,
  scale: number,
  paint: (pen: CanvasRenderingContext2D, inks: Inks) => void,
): Printed => {
  const laid = (much: number, inks: Inks): Texture | null =>
    pictureOf(
      sheetOf(
        Math.round(wide * scale * much),
        Math.round(high * scale * much),
        (pen) => {
          pen.scale(scale * much, scale * much);
          paint(pen, inks);
        },
      ),
    );
  const shine: CanvasTexture | Texture | null = laid(0.5, foil);
  if (shine !== null) shine.colorSpace = NoColorSpace;
  return { map: laid(1, colours), shine };
};

// Every card on one sheet, five across: the fronts in their order, then the back; and under them a strip of gilt, for their edges.
const across = 5;
const [wide, high, strip] = [720, 1_020, 40];
const down = Math.ceil((promptCards.length + 1) / across);
const [whole, tall] = [wide * across, high * down + strip];
export const backCell = promptCards.length;

// Where on the sheet a place on a card is (0 to 1 across it and up it).
export const onSheet = (
  cell: number,
  u: number,
  v: number,
): readonly [number, number] => [
  ((cell % across) + u) / across,
  1 - ((Math.floor(cell / across) + 1 - v) * high) / tall,
];
export const giltAt: readonly [number, number] = [0.5, strip / tall / 2];

let cards: Printed | null = null;
export function cardsSheet(): Printed {
  cards ??= sheet(whole, tall, 0.56, (pen, inks) => {
    pen.fillStyle = inks.gold("#e2ae4c");
    pen.fillRect(0, 0, whole, tall);
    for (let cell = 0; cell <= backCell; cell += 1) {
      pen.save();
      pen.translate((cell % across) * wide, Math.floor(cell / across) * high);
      if (cell === backCell) paintBack(pen, inks);
      else paintFront(pen, cell, inks);
      pen.restore();
    }
  });
  return cards;
}

let box: Printed | null = null;
export function printedBox(): Printed {
  box ??= sheet(
    2 * (boxSheet.wide + boxSheet.deep),
    boxSheet.high + boxSheet.deep,
    0.42,
    paintBox,
  );
  return box;
}

let runner: Texture | null | undefined;
export function runnerSheet(): Texture | null {
  runner ??= pictureOf(
    sheetOf(420, 1_840, (pen) => {
      paintRunner(pen, 420, 1_840);
    }),
  );
  return runner;
}
