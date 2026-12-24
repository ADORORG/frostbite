import { compose, type Shape, sizes } from "../card/shapes.ts";
import { cardCopy, playAt } from "../script/cards.ts";
import type { Card } from "./cards.ts";
import { element } from "./elements.ts";
import { holdCard } from "./card-hold.ts";

// The panel where a player keeps their cards: the run's one by one, each to turn over and tip to the light, and to save or share as the
// card, a square post or a tall story. The platform's frame may forbid downloads and sharing, so the panel always says how to save the
// picture by hand (the browser's own menu on an image works in any frame).
const saveHint =
  "Tap the card to turn it over. Right-click it, or press and hold, to save the picture.";
const triedHint =
  "If nothing was saved, right-click or press and hold the card and choose to save the image.";
const noShare =
  "Sharing is not offered here. Save the card, then share it from your photos.";

export interface CardPanel {
  close(): void;
  isOpen(): boolean;
  // Opens on a run's cards, at one of them (or the newest).
  open(cards: readonly Card[], at?: number): void;
}

const shapeOf = (name: string | undefined): Shape =>
  name === "square" || name === "story" ? name : "card";

export function createCardPanel(): CardPanel {
  const root = element("card-panel", "div");
  const image = element("card-image", "img");
  const back = element("card-back", "img");
  const hint = element("card-hint", "p");
  const count = element("card-count", "span");
  const previous = element("card-previous", "button");
  const next = element("card-next", "button");
  const over = element("card-turn", "button");
  const held = holdCard(
    element("card-holder", "div"),
    element("card-turner", "div"),
  );
  const shapes = [
    ...root.querySelectorAll<HTMLButtonElement>("button[data-shape]"),
  ];
  let cards: readonly Card[] = [];
  let at = 0;
  let shape: Shape = "card";
  const canvas = document.createElement("canvas");

  function show(): void {
    const card = cards[at];
    if (card === undefined) return;
    count.textContent = `${String(at + 1)} of ${String(cards.length)}`;
    previous.disabled = at === 0;
    next.disabled = at >= cards.length - 1;
    over.disabled = shape !== "card";
    root.dataset.shape = shape;
    for (const button of shapes)
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.shape === shape),
      );
    held.fit(sizes[shape], shape === "card");
    if (!compose(canvas, shape, card.faces, card.photo, card.facts)) {
      hint.textContent = "This browser could not draw the card.";
      return;
    }
    const { words } = card.facts;
    image.src = canvas.toDataURL("image/png");
    if (back.src === "") back.src = card.faces.back.toDataURL("image/png");
    image.alt = `${words.title}. ${words.line}`;
    hint.textContent = saveHint;
  }

  const fileName = (): string =>
    `peaceful-savage-${(cards[at]?.facts.words.title ?? "card").toLowerCase().replace(/[^a-z]+/g, "-")}-${shape}.png`;

  function download(): void {
    const link = document.createElement("a");
    link.href = image.src;
    link.download = fileName();
    link.click();
    hint.textContent = triedHint;
  }

  function share(): void {
    const card = cards[at];
    if (card === undefined) return;
    canvas.toBlob((blob) => {
      const file =
        blob === null
          ? null
          : new File([blob], fileName(), { type: "image/png" });
      const { line, title } = card.facts.words;
      const offer = {
        files: file === null ? [] : [file],
        text: `${line} ${cardCopy.play} ${playAt}`,
        title,
      };
      if (
        file === null ||
        typeof navigator.canShare !== "function" ||
        !navigator.canShare(offer)
      ) {
        hint.textContent = noShare;
        return;
      }
      navigator.share(offer).then(
        () => {
          hint.textContent = "Shared. Thank you for passing the light on.";
        },
        () => {
          hint.textContent = saveHint;
        },
      );
    });
  }

  const turnTo = (to: number): void => {
    at = Math.min(cards.length - 1, Math.max(0, to));
    held.face();
    show();
  };
  previous.addEventListener("click", () => {
    turnTo(at - 1);
  });
  next.addEventListener("click", () => {
    turnTo(at + 1);
  });
  over.addEventListener("click", held.over);
  for (const button of shapes)
    button.addEventListener("click", () => {
      shape = shapeOf(button.dataset.shape);
      show();
    });
  element("card-download", "button").addEventListener("click", download);
  element("card-share", "button").addEventListener("click", share);
  const close = (): void => {
    root.hidden = true;
  };
  element("card-close", "button").addEventListener("click", close);
  // Its keys are its own while it is open: the arrows go from card to card and Escape shuts it.
  window.addEventListener("keydown", (event) => {
    if (root.hidden) return;
    if (event.code === "Escape") close();
    else if (event.code === "ArrowLeft") turnTo(at - 1);
    else if (event.code === "ArrowRight") turnTo(at + 1);
  });
  return {
    close,
    isOpen: () => !root.hidden,
    open(list, first = list.length - 1) {
      if (list.length === 0) return;
      cards = list;
      root.hidden = false;
      turnTo(first);
    },
  };
}
