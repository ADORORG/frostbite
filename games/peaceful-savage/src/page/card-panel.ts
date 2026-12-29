import { byInput } from "@frostbite/game-sdk/touch";

import { markOf } from "../card/facts.ts";
import { registered } from "../card/fine-print.ts";
import { compose, type Shape, sizes } from "../card/shapes.ts";
import { cardCopy, panelCopy } from "../script/cards.ts";
import type { Card } from "./cards.ts";
import { passOn } from "./card-pass.ts";
import { element } from "./elements.ts";
import { holdCard } from "./card-hold.ts";
import { writeWithCaps } from "./keycaps.ts";
import { createRegistrar } from "./registrar.ts";

// A share card held up over the game: one just won, which whirls in by itself (`dealing.ts`), or the run's cards, one by one, from the
// backpack or the Cards button. Each is there to turn over and tip to the light, and to share or save as the card, a square post or a tall
// story. The run stands still behind it, and none of its keys reach the run. Each time a card is held up, and after each time it is shared
// or saved, it is a new copy with a number of its own in fine print, for a picture saved by hand is saved without the page knowing.
export interface CardPanel {
  close(): void;
  // Holds up one just won, over the run it was won in.
  deal(card: Card, won: Won): void;
  isOpen(): boolean;
  // How many are waiting behind the one held up.
  left(count: number): void;
  // Opens on a run's cards, at one of them (or the newest).
  open(cards: readonly Card[], at?: number): void;
}

export interface Won {
  // It has been put down.
  readonly away: () => void;
  readonly left: number;
  // Those still waiting are not wanted.
  readonly onward: () => void;
  // Whether there is a run to go on with.
  readonly playing: boolean;
}

export interface PanelParts {
  readonly now?: () => number;
  readonly number?: ReturnType<typeof createRegistrar>;
  // The player's own choice, whether each card comes up as it is won.
  readonly showCards?: (on: boolean) => void;
  readonly up?: () => boolean;
}

// A card comes up in the middle of things, so a press already on its way does not put it down unseen; and Space, which jumps, not for
// longer still.
export const armedMs = 900;
export const hopMs = 2_000;

// The words for a keyboard, or for a thumb.
const said = ([keys, thumb]: readonly [string, string]): string =>
  byInput(keys, thumb);
const shapeOf = (name: string | undefined): Shape =>
  name === "square" || name === "story" ? name : "card";

export function createCardPanel({
  now = () => performance.now(),
  number = createRegistrar(),
  showCards = () => undefined,
  up = () => true,
}: PanelParts = {}): CardPanel {
  const root = element("card-panel", "div");
  const heading = element("card-title", "h2");
  const image = element("card-image", "img");
  const back = element("card-back", "img");
  const hint = element("card-hint", "p");
  const count = element("card-count", "span");
  const previous = element("card-previous", "button");
  const next = element("card-next", "button");
  const over = element("card-turn", "button");
  const shut = element("card-close", "button");
  const all = element("card-onward", "button");
  const each = element("card-each", "input");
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
  // The one just won that is held up, if it is one, and since when.
  let won: Won | null = null;
  let waiting = 0;
  let since = 0;
  const canvas = document.createElement("canvas");
  const copy = document.createElement("canvas");
  let named = "";

  const say = (words: string, byHand = false): void => {
    hint.textContent = words;
    root.dataset.byhand = String(byHand);
  };
  const show = (): void => {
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
    const { words } = card.facts;
    named = number(card.facts);
    const [, metal] = markOf(words.id);
    const { back: behind, front } = card.faces;
    const faces = {
      back: behind,
      front: registered(copy, front, named, metal),
    };
    if (!compose(canvas, shape, faces, card.photo, card.facts)) {
      say(panelCopy.undrawn);
      return;
    }
    image.src = canvas.toDataURL("image/png");
    if (back.src === "") back.src = card.faces.back.toDataURL("image/png");
    image.alt = `${words.title}. ${words.line} ${cardCopy.number} ${named}.`;
    say(said(panelCopy.hint));
  };
  const label = (): void => {
    const more = won !== null && waiting > 0;
    const on = won?.playing === true ? panelCopy.play : panelCopy.close;
    all.hidden = !more;
    all.textContent = on[1];
    if (more) shut.textContent = panelCopy.following(waiting);
    else writeWithCaps(shut, said(on));
  };
  const hold = (list: readonly Card[], first: number): void => {
    cards = list;
    at = Math.min(list.length - 1, Math.max(0, first));
    since = now();
    heading.textContent = won === null ? panelCopy.yours : panelCopy.fresh;
    root.dataset.fresh = String(won !== null);
    each.checked = up();
    held.face();
    show();
    label();
    root.hidden = false;
    if (navigator.userActivation?.isActive ?? true)
      shut.focus({ preventScroll: true });
  };
  const ready = (least = armedMs): boolean =>
    won === null || now() - since >= least;
  const away = (): void => {
    if (root.hidden || !ready()) return;
    const was = won;
    won = null;
    root.hidden = true;
    was?.away();
  };
  const onward = (): void => {
    if (!ready()) return;
    won?.onward();
    away();
  };
  const turnTo = (to: number): void => {
    at = Math.min(cards.length - 1, Math.max(0, to));
    held.face();
    show();
  };
  const pass = (how: "save" | "share"): void => {
    const card = cards[at];
    if (card === undefined || !ready()) return;
    void passOn(how, { canvas, card, named, shape, source: image.src }).then(
      (answer) => {
        if (root.hidden || cards[at] !== card) return;
        // The number on a picture that has gone out is never used again. One that must be taken by hand stays: it is the one being pressed.
        if (answer === "saved" || answer === "shared") show();
        if (answer === "closed") return;
        say(said(panelCopy[answer]), answer !== "shared");
      },
    );
  };
  previous.addEventListener("click", () => turnTo(at - 1));
  next.addEventListener("click", () => turnTo(at + 1));
  over.addEventListener("click", held.over);
  shut.addEventListener("click", away);
  all.addEventListener("click", onward);
  element("card-download", "button").addEventListener("click", () =>
    pass("save"),
  );
  element("card-share", "button").addEventListener("click", () =>
    pass("share"),
  );
  for (const button of shapes)
    button.addEventListener("click", () => {
      shape = shapeOf(button.dataset.shape);
      show();
    });
  each.addEventListener("change", () => {
    showCards(each.checked);
    if (each.checked) return;
    won?.onward();
    waiting = 0;
    label();
  });
  // Heard before the game's own keys, and none of them reaches the run: the arrows go from card to card (or turn over the one just won),
  // and E, Enter or Space puts it down.
  const step = (by: number): void => {
    if (won === null) turnTo(at + by);
    else held.over();
  };
  window.addEventListener(
    "keydown",
    (event) => {
      if (root.hidden || event.code === "Tab") return;
      event.stopImmediatePropagation();
      const { code, target } = event;
      const pressing = ["Enter", "NumpadEnter", "Space"].includes(code);
      const other =
        target instanceof HTMLElement &&
        target !== shut &&
        root.contains(target);
      if (other && pressing) return;
      event.preventDefault();
      if (event.repeat) return;
      if (code === "ArrowLeft") step(-1);
      else if (code === "ArrowRight") step(1);
      else if (code === "Escape") onward();
      else if (code === "Space" ? ready(hopMs) : pressing || code === "KeyE")
        away();
    },
    true,
  );
  return {
    close() {
      won = null;
      root.hidden = true;
    },
    deal(card, fresh) {
      won = fresh;
      waiting = fresh.left;
      shape = "card";
      hold([card], 0);
    },
    isOpen: () => !root.hidden,
    left(many) {
      waiting = many;
      if (won !== null) label();
    },
    open(list, first = list.length - 1) {
      if (list.length === 0) return;
      won = null;
      hold(list, first);
    },
  };
}
