import {
  type Card,
  drawCard,
  type ResultCard,
} from "@frostbite/game-sdk/guide";

import { guide } from "../guide.ts";
import { element } from "./elements.ts";
import type { OpeningShow } from "./opening.ts";

// What fills the screen before a run while neither the opening nor the carousel plays. While the platform answers and the dragons are
// made ready it is the opening's own first picture, close on the tiger's sleeping eyes, and the opening takes over from it where it
// stands: the page (`index.html`) shows it before any script has run, and the card layer draws the same picture at the display's own
// pixels. Words are shown (`guide.ts`) only where there is no three-dimensional view to play an opening in, or if it never comes.
export interface FirstScreen {
  // The three-dimensional view has been made, or cannot be.
  made(deep: boolean, time: number): void;
  // The card for this moment; `bare` is whether nothing else is there to be seen.
  card(bare: boolean, time: number): Card | null;
}

// The opening's first picture, as the card layer is asked for it.
export const closeUp: ResultCard = { rows: [] };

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
  let until = Number.POSITIVE_INFINITY;
  element("opening-still", "img");
  return {
    card(bare, time) {
      const waits = bare && time < until;
      opening.wait(waits);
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

// Draws the card layer: the first picture, filling the screen from its middle as the page's own does, or a card of words.
export function drawFront(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: Card,
): void {
  const image = card === closeUp ? picture() : null;
  if (image === null) {
    if (card !== closeUp) drawCard(context, width, height, card);
    return;
  }
  const scale = Math.max(
    width / image.naturalWidth,
    height / image.naturalHeight,
  );
  const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
  context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
}
