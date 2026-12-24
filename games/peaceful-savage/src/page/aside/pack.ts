import type { PlayState } from "../../rules/types.ts";
import { type Find, findWords, relicFinds } from "../../script/finds.ts";
import { packWords } from "../../script/pack.ts";
import type { Card } from "../cards.ts";
import { element } from "../elements.ts";
import { cluesIn, packed, relicsIn, treasures, treasuresIn } from "./finds.ts";

// The backpack: a button in the corner of the screen (or the I key), and, opened, everything the lead has found, each with its own small
// picture, and the cards won. Picking one up holds it close (`examine.ts`), or opens the card to save and share. What is not found yet is
// a dark place where it will go. The run stands still while it is open; left alone, it shuts itself and the run goes on.
export interface Pack {
  // Something has just gone into it.
  bump(): void;
  close(): void;
  open(): void;
  readonly opened: () => boolean;
  // Shows what is in it now; `picture` draws something found, one of them a frame so the page keeps up.
  show(
    state: PlayState,
    cards: readonly Card[],
    running: boolean,
    picture: (find: Find) => HTMLCanvasElement | null,
    time: number,
  ): void;
  toggle(): void;
}

// How long it stays open with nobody touching it, in milliseconds.
export const packStays = 9_000;
const small = 132;

export function createPack(doing: {
  readonly card: (index: number) => void;
  // Whether something lies over it that has the keys (a card, opened).
  readonly covered: () => boolean;
  readonly look: (find: Find, shelf: readonly Find[]) => void;
}): Pack {
  const button = element("pack-toggle", "button");
  const count = element("pack-count", "strong");
  const panel = element("pack-panel", "div");
  const shut = element("pack-close", "button");
  const left = element("pack-left", "span");
  const shelves = {
    cards: element("pack-cards", "ul"),
    clues: element("pack-clues", "ul"),
    relics: element("pack-relics", "ul"),
    treasures: element("pack-treasures", "ul"),
  };
  element("pack-name", "h2").textContent = packWords.name;
  element("pack-hint", "p").textContent = packWords.hint;
  shut.textContent = packWords.close;
  button.setAttribute("aria-label", packWords.name);
  const headed = (id: string, words: string): void => {
    element(id, "h3").textContent = words;
  };
  headed("pack-treasures-head", packWords.treasures);
  headed("pack-relics-head", packWords.relics);
  headed("pack-clues-head", packWords.clues);
  headed("pack-cards-head", packWords.cards);
  const pictures = new Map<Find, HTMLCanvasElement>();
  const wanting = new Map<Find, HTMLElement>();
  let written = "";
  let available = false;
  // When it was last touched: null for only just now.
  let touched: number | null = null;
  const touch = (): void => {
    touched = null;
  };
  for (const kind of [
    "focusin",
    "pointerdown",
    "pointermove",
    "touchmove",
    "wheel",
  ])
    panel.addEventListener(kind, touch, { passive: true });

  const place = (
    name: string,
    filled: boolean,
    press: () => void,
  ): { readonly frame: HTMLElement; readonly item: HTMLLIElement } => {
    const item = document.createElement("li");
    const one = document.createElement("button");
    one.type = "button";
    one.disabled = !filled;
    one.className = "pack-thing";
    const frame = document.createElement("span");
    frame.className = "pack-picture";
    const words = document.createElement("span");
    words.className = "pack-words";
    words.textContent = filled ? name : packWords.empty;
    one.append(frame, words);
    if (filled) one.addEventListener("click", press);
    item.append(one);
    return { frame, item };
  };
  const lay = (
    shelf: HTMLElement,
    all: readonly Find[],
    found: readonly Find[],
  ): void => {
    shelf.replaceChildren(
      ...all.map((find) => {
        const filled = found.includes(find);
        const { frame, item } = place(findWords(find).name, filled, () =>
          doing.look(find, found),
        );
        const known = pictures.get(find);
        if (filled && known !== undefined) frame.append(known);
        else if (filled) wanting.set(find, frame);
        return item;
      }),
    );
  };
  const deal = (cards: readonly Card[]): void => {
    if (cards.length === 0) {
      const none = document.createElement("li");
      none.className = "pack-none";
      none.textContent = packWords.none;
      shelves.cards.replaceChildren(none);
      return;
    }
    shelves.cards.replaceChildren(
      ...cards.map((card, index) => {
        const { frame, item } = place(card.facts.words.title, true, () =>
          doing.card(index),
        );
        const face = document.createElement("canvas");
        face.width = small;
        face.height = Math.round((small * 7) / 5);
        face
          .getContext("2d")
          ?.drawImage(card.faces.front, 0, 0, face.width, face.height);
        frame.classList.add("pack-card");
        frame.append(face);
        return item;
      }),
    );
  };
  const open = (now: boolean): void => {
    panel.hidden = !now;
    touch();
    button.setAttribute("aria-expanded", String(now));
    if (now) shut.focus({ preventScroll: true });
  };
  const toggle = (): void => {
    if (available || !panel.hidden) open(panel.hidden);
  };
  button.addEventListener("click", toggle);
  shut.addEventListener("click", () => {
    open(false);
  });
  // Its keys are its own while it is open: the arrows go from thing to thing, and I or Escape shuts it.
  const step = (by: number): void => {
    const things = [
      ...panel.querySelectorAll<HTMLButtonElement>(".pack-thing:enabled"),
    ];
    const at = things.findIndex((one) => one === document.activeElement);
    things[(at + by + things.length) % things.length]?.focus();
  };
  window.addEventListener(
    "keydown",
    (event) => {
      if (doing.covered()) return;
      if (event.code === "KeyI" && !event.repeat) {
        toggle();
        return;
      }
      if (panel.hidden) return;
      touch();
      event.stopImmediatePropagation();
      if (event.code === "Escape") open(false);
      else if (event.code === "ArrowRight" || event.code === "ArrowDown")
        step(1);
      else if (event.code === "ArrowLeft" || event.code === "ArrowUp") step(-1);
      else return;
      event.preventDefault();
    },
    true,
  );
  return {
    bump() {
      button.classList.remove("bumped");
      void button.offsetWidth;
      button.classList.add("bumped");
    },
    close() {
      open(false);
    },
    open() {
      open(true);
    },
    opened: () => !panel.hidden,
    show(state, cards, running, picture, time) {
      available = running || cards.length > 0;
      button.hidden = !available;
      const all = packed(state);
      const total = all.length + cards.length;
      if (count.textContent !== String(total))
        count.textContent = String(total);
      if (panel.hidden) return;
      // (A card opened over it is being looked at: its time has not begun.)
      if (touched === null || doing.covered()) touched = time;
      const stays = 1 - (time - touched) / packStays;
      if (stays <= 0) {
        open(false);
        return;
      }
      left.style.transform = `scaleX(${stays.toFixed(3)})`;
      const now = `${all.join()}|${String(cards.length)}`;
      if (now !== written) {
        written = now;
        wanting.clear();
        lay(shelves.treasures, treasures, treasuresIn(state));
        lay(shelves.relics, relicFinds, relicsIn(state));
        const clues = cluesIn(state);
        lay(shelves.clues, clues, clues);
        deal(cards);
      }
      const [next] = wanting;
      if (next === undefined) return;
      const [find, frame] = next;
      wanting.delete(find);
      const drawn = picture(find);
      if (drawn === null) return;
      pictures.set(find, drawn);
      frame.replaceChildren(drawn);
    },
    toggle,
  };
}
