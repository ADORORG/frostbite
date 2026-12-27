import type { Shape } from "../card/shapes.ts";
import { cardCopy, playAt } from "../script/cards.ts";
import type { Card } from "./cards.ts";

// Passing a card on: into the player's own files, or to somebody else by the phone's own share sheet. The platform's frame may allow neither,
// and nothing on the page can change that; but the browser's own menu on a picture works in any frame, and on a phone has Share in it. So
// the answer says what came of it, for the page to say the rest.
export type Passed = "blocked" | "closed" | "saved" | "shared";

export interface Passing {
  readonly canvas: HTMLCanvasElement;
  readonly card: Card;
  // The number on this copy.
  readonly named: string;
  readonly shape: Shape;
  // The picture as it is shown.
  readonly source: string;
}

export const fileName = ({ card, named, shape }: Passing): string =>
  `peaceful-savage-${card.facts.words.title.toLowerCase().replace(/[^a-z]+/g, "-")}-${shape}-${named.slice(0, 9).replace(" ", "")}.png`;

function save(passing: Passing): Passed {
  const link = document.createElement("a");
  link.href = passing.source;
  link.download = fileName(passing);
  link.click();
  return "saved";
}

async function share(passing: Passing): Promise<Passed> {
  const blob = await new Promise<Blob | null>((done) => {
    passing.canvas.toBlob(done);
  });
  if (blob === null) return "blocked";
  const { line, title } = passing.card.facts.words;
  const offer = {
    files: [new File([blob], fileName(passing), { type: "image/png" })],
    text: `${line} ${cardCopy.play} ${playAt}`,
    title,
  };
  if (typeof navigator.canShare !== "function" || !navigator.canShare(offer))
    return "blocked";
  try {
    await navigator.share(offer);
    return "shared";
  } catch (error) {
    // Shut by the player, which is their own business; anything else is the frame saying no.
    return error instanceof DOMException && error.name === "AbortError"
      ? "closed"
      : "blocked";
  }
}

export const passOn = async (
  how: "save" | "share",
  passing: Passing,
): Promise<Passed> => (how === "save" ? save(passing) : share(passing));
