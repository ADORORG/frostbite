import { cardWords, playAt } from "../script/cards.ts";
import { checkPicture } from "./check.ts";
import { drawMilestoneCard } from "./milestone-card.ts";
import type { Entry } from "./seal/sealed.ts";

// The cards, dealt as they are won: one at a time, over the place it was won in, with Share and Save beside it. They are dealt at the quiet
// moments (between rounds, and at the end), the run standing still, so no card costs anybody a second; none is ever dropped, and whoever
// wants none can switch them off. The platform's frame may forbid downloads and sharing, so whatever happens it says how to keep the
// picture by hand.
export interface Won {
  readonly title: string;
  readonly entry: Omit<Entry, "copy">;
}

export interface Deal {
  readonly win: (won: Won) => void;
  // How many are waiting to be shown.
  readonly waiting: () => number;
  readonly isOpen: () => boolean;
  // Deals what is waiting, and calls `after` when the player has seen enough; at once if there is nothing to deal.
  // `onward` is the button that goes on without looking at the rest.
  readonly open: (after: () => void, onward?: string) => void;
  // A new run: whatever was not looked at is let go.
  readonly reset: () => void;
}

const nonce = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

export function createDeal(
  panel: HTMLElement,
  portrait: () => HTMLCanvasElement | null,
  sound: () => void,
): Deal {
  const part = <T extends HTMLElement>(name: string, type: new () => T): T => {
    const found = panel.querySelector(`[data-part="${name}"]`);
    if (!(found instanceof type)) throw new Error(`Missing ${name}`);
    return found;
  };
  const image = part("card", HTMLImageElement);
  const hint = part("hint", HTMLElement);
  const share = part("share", HTMLButtonElement);
  const save = part("save", HTMLButtonElement);
  const next = part("next", HTMLButtonElement);
  const later = part("later", HTMLButtonElement);
  const ask = part("ask", HTMLButtonElement);
  const file = part("file", HTMLInputElement);
  const wanted = part("wanted", HTMLInputElement);
  part("wanted-words", HTMLElement).textContent = cardWords.again;
  share.textContent = cardWords.share;
  save.textContent = cardWords.save;
  ask.textContent = cardWords.ask;

  const up = (on: boolean): void => {
    panel.hidden = !on;
    panel.parentElement?.classList.toggle("dealing", on);
  };

  const canvas = document.createElement("canvas");
  const copies = new Map<string, number>();
  let waiting: Won[] = [];
  let shown: Won | null = null;
  let after: (() => void) | null = null;
  let picture: File | null = null;

  // Every time a card is struck, and again once it has been taken, it is another copy with a seal of its own.
  const strike = (won: Won): void => {
    const { entry, title } = won;
    const copy = (copies.get(entry.card) ?? 0) + 1;
    copies.set(entry.card, copy);
    drawMilestoneCard(canvas, { ...entry, copy }, title, portrait(), nonce());
    image.src = canvas.toDataURL("image/png");
    image.alt = title;
    picture = null;
    canvas.toBlob((blob) => {
      if (blob !== null && shown === won)
        picture = new File([blob], `floe-run-${entry.card}.png`, {
          type: "image/png",
        });
    }, "image/png");
  };
  const turn = (): void => {
    const won = waiting.shift();
    if (won === undefined || !wanted.checked) {
      if (!wanted.checked) waiting = [];
      close();
      return;
    }
    shown = won;
    hint.textContent = cardWords.hint;
    next.textContent =
      waiting.length > 0 ? cardWords.more(waiting.length) : later.textContent;
    later.hidden = waiting.length === 0;
    strike(won);
    // (So that each one comes in, and not only the first.)
    image.classList.remove("in");
    void image.offsetWidth;
    image.classList.add("in");
    sound();
    next.focus({ preventScroll: true });
  };
  const close = (): void => {
    up(false);
    shown = null;
    const done = after;
    after = null;
    done?.();
  };

  next.addEventListener("click", turn);
  // On with the run: the rest of the cards keep until the next quiet moment.
  later.addEventListener("click", close);
  save.addEventListener("click", () => {
    if (shown === null) return;
    const anchor = document.createElement("a");
    anchor.href = image.src;
    anchor.download = `floe-run-${shown.entry.card}.png`;
    anchor.click();
    hint.textContent = cardWords.saved;
  });
  share.addEventListener("click", () => {
    if (shown === null) return;
    const refused = (error?: unknown): void => {
      const left = error instanceof DOMException && error.name === "AbortError";
      hint.textContent = left ? cardWords.hint : cardWords.unshared;
    };
    if (typeof navigator.share !== "function") return refused();
    navigator
      .share({
        text: `${shown.title}. ${cardWords.play} ${playAt}`,
        ...(picture === null ? {} : { files: [picture] }),
      })
      .then(() => {
        if (shown !== null) strike(shown);
      }, refused);
  });
  ask.addEventListener("click", () => file.click());
  file.addEventListener("change", () => {
    const given = file.files?.[0];
    if (given === undefined) return;
    hint.textContent = cardWords.looking;
    void checkPicture(given).then((said) => {
      hint.textContent = said ?? cardWords.none;
      file.value = "";
    });
  });
  // While a card is up its keys are its own, and none reaches the run.
  window.addEventListener(
    "keydown",
    (event) => {
      if (panel.hidden) return;
      event.stopImmediatePropagation();
      if (event.code === "Escape") close();
    },
    true,
  );

  return {
    isOpen: () => !panel.hidden,
    open(done, onward = cardWords.keep) {
      if (waiting.length === 0 || !wanted.checked) {
        waiting = [];
        done();
        return;
      }
      after = done;
      later.textContent = onward;
      up(true);
      turn();
    },
    reset() {
      waiting = [];
      after = null;
      shown = null;
      up(false);
    },
    waiting: () => (wanted.checked ? waiting.length : 0),
    win: (won) => void waiting.push(won),
  };
}
