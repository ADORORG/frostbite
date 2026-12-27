import {
  type Card,
  drawCard,
  type ResultCard,
} from "@frostbite/game-sdk/guide";

import { byHand, whenInHand } from "../in-hand.ts";
import { beginWith, guide } from "../guide.ts";
import { element } from "./elements.ts";
import type { OpeningShow } from "./opening.ts";

// What the card layer shows before a run. While the platform answers and the dragons are
// made ready it is the opening's own first picture, close on the tiger's sleeping eyes, and the opening takes over from it where it
// stands: the page (`index.html`) shows it before any script has run, and the card layer draws the same picture at the display's own
// pixels. In the carousel it says how to begin, under the dragon chosen. A card of words (`guide.ts`) is shown only where there is no
// three-dimensional view to play an opening in, or if it never comes.
export interface FirstScreen {
  // The three-dimensional view has been made, or cannot be.
  made(deep: boolean, time: number): void;
  // The card for this moment; `bare` is whether nothing else is there to be seen, `choosing` whether the carousel waits for a choice.
  card(bare: boolean, choosing: boolean, time: number): Card | null;
}

// The opening's first picture, as the card layer is asked for it.
export const closeUp: ResultCard = { rows: [] };

// How to begin, as the card layer is asked for it.
export const toBegin = (): ResultCard => ({
  rows: [
    {
      colour: "#ffcf6a",
      text: byHand(beginWith.key, beginWith.touch, beginWith.held),
      weight: 1,
    },
    { colour: "#f6ecd8", text: beginWith.does, weight: 0.68 },
  ],
});

// How long the dragons are waited for once there is a view, before it falls back on words.
export const patience = 60_000;

const picture = (): HTMLImageElement | null => {
  const image = document.getElementById("opening-still");
  return image instanceof HTMLImageElement &&
    image.complete &&
    image.naturalWidth > 0
    ? image
    : null;
};

export function createFirstScreen(opening: OpeningShow): FirstScreen {
  let begin = toBegin();
  whenInHand(() => (begin = toBegin()));
  let until = Number.POSITIVE_INFINITY;
  element("opening-still", "img");
  return {
    card(bare, choosing, time) {
      const waits = bare && time < until;
      opening.wait(waits);
      if (choosing) return begin;
      if (!bare) return null;
      if (!waits) return guide;
      return picture() === null ? null : closeUp;
    },
    made(deep, time) {
      until = deep ? time + patience : Number.NEGATIVE_INFINITY;
      if (!deep) opening.drop();
    },
  };
}

// Where the words that say how to begin go, on a screen `width` by `height`: between the arrows that turn the ring or, where the carousel's
// card is low and wide (a phone held upright), in the clear just above that.
export function beginAt(
  width: number,
  height: number,
): { readonly x: number; readonly y: number; readonly upright: boolean } {
  const boxOf = (id: string): DOMRect | undefined =>
    document.getElementById(id)?.getBoundingClientRect();
  const [screen, left, right] = [
    boxOf("screen"),
    boxOf("lobby-prev"),
    boxOf("lobby-next"),
  ];
  const pane = document.querySelector(".lobby-card")?.getBoundingClientRect();
  const [x0, y0] = [screen?.left ?? 0, screen?.top ?? 0];
  if (width < height * 0.8)
    return { upright: true, x: width / 2, y: (pane?.top ?? height) - y0 - 22 };
  const middle = ((left?.left ?? 0) + (right?.right ?? 0)) / 2 - x0;
  return {
    upright: false,
    x: middle,
    y: ((left?.top ?? 0) + (left?.bottom ?? 0)) / 2 - y0,
  };
}

function drawBegin(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  { rows }: ResultCard,
): void {
  const { upright, x, y } = beginAt(width, height);
  const size = 21;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = 5;
  context.strokeStyle = "rgb(8 6 4 / 0.82)";
  const line = (text: string, colour: string, weight: number, at: number) => {
    context.font = `800 ${String(Math.round(size * weight))}px system-ui, sans-serif`;
    context.strokeText(text, x, at);
    context.fillStyle = colour;
    context.fillText(text, x, at);
  };
  const [first] = rows;
  if (upright && first !== undefined)
    line(rows.map((row) => row.text).join(" "), first.colour, 0.9, y);
  else
    for (const [k, row] of rows.entries())
      line(row.text, row.colour, row.weight, y + (k - 0.45) * size);
}

// Draws the card layer: the first picture, filling the screen from its middle as the page's own does; how to begin; or a card of words.
export function drawFront(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: Card,
): void {
  if (card !== closeUp) {
    if ("rows" in card && card.rows[1]?.text === beginWith.does)
      drawBegin(context, width, height, card);
    else drawCard(context, width, height, card);
    return;
  }
  const image = picture();
  if (image === null) return;
  const scale = Math.max(
    width / image.naturalWidth,
    height / image.naturalHeight,
  );
  const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
  context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
}
