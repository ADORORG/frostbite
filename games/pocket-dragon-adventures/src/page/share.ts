import type { CardFacts } from "../card/facts.ts";
import { type CardId, cardWords, lineOf, playAt } from "../script/cards.ts";
import type { Cards } from "./cards.ts";
import { element } from "./elements.ts";

// The album: one card at a time, as a picture, to save, to share, or to send with the link to where the game is played. The platform's frame
// may forbid downloads, sharing and the clipboard, so whatever happens it says how to save the picture by hand (the browser's own menu on
// a picture works in any frame), and the link is there to select.
export interface Album {
  open(id: CardId): void;
  // Shows this very card, and saves or shares it at once: for the buttons beside one that is held up.
  take(card: CardFacts, how: "save" | "share"): void;
  isOpen(): boolean;
}

export function createAlbum(
  cards: () => Cards,
  onOpen: () => void,
  onClose: () => void,
): Album {
  const box = element("album", "div");
  const image = element("album-image", "img");
  const hint = element("album-hint", "p");
  const link = element("album-link", "input");
  const save = element("album-save", "button");
  const send = element("album-share", "button");
  const copy = element("album-copy", "button");
  const shut = element("album-close", "button");
  const previous = element("album-previous", "button");
  const next = element("album-next", "button");
  save.textContent = cardWords.save;
  send.textContent = cardWords.share;
  copy.textContent = cardWords.copy;
  shut.textContent = cardWords.close;
  link.value = playAt;
  send.hidden = typeof navigator.share !== "function";
  let shown: CardFacts | null = null;
  let file: File | null = null;
  let asked = 0;
  const nameOf = (card: CardFacts): string =>
    `pocket-dragon-adventures-${card.id}.png`;
  // Every time a card is shown, and again as soon as it has been taken, it is another copy, with a seal of its own.
  const strike = async (card: CardFacts): Promise<void> => {
    shown = card;
    file = null;
    const ticket = (asked += 1);
    const drawn = await cards().copy(card);
    if (ticket !== asked) return;
    image.hidden = drawn === null;
    if (drawn === null) return;
    image.src = drawn.toDataURL("image/png");
    image.alt = `${cards().titleOf(card.id)}. ${lineOf(card.id)}`;
    await new Promise<void>((done) =>
      drawn.toBlob((blob) => {
        if (blob !== null && ticket === asked)
          file = new File([blob], nameOf(card), { type: "image/png" });
        done();
      }, "image/png"),
    );
  };
  const show = (card: CardFacts): Promise<void> => {
    hint.textContent = cardWords.hint;
    return strike(card);
  };
  const taken = (card: CardFacts): void => {
    cards().taken();
    if (shown === card) void strike(card);
  };
  const turn = (by: number): void => {
    const all = cards().list();
    const at = all.findIndex((card) => card.id === shown?.id);
    const other = all[(at + by + all.length) % all.length];
    if (other !== undefined) void show(other);
  };
  const close = (): void => {
    box.hidden = true;
    onClose();
    shown = null;
    asked += 1;
  };
  previous.addEventListener("click", () => turn(-1));
  next.addEventListener("click", () => turn(1));
  shut.addEventListener("click", close);
  const saveIt = (): void => {
    if (shown === null || image.src === "") return;
    const anchor = document.createElement("a");
    anchor.href = image.src;
    anchor.download = nameOf(shown);
    anchor.hidden = true;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    hint.textContent = cardWords.saved;
    taken(shown);
  };
  const shareIt = (): void => {
    const card = shown;
    if (card === null || send.hidden) return;
    const data: ShareData = {
      text: `${lineOf(card.id)} ${cardWords.play} ${playAt}`,
      title: `${cardWords.game[0]} ${cardWords.game[1]}`,
      ...(file === null ? {} : { files: [file] }),
    };
    void navigator.share(data).then(
      () => {
        hint.textContent = cardWords.shared;
        taken(card);
      },
      (error: unknown) => {
        const left =
          error instanceof DOMException && error.name === "AbortError";
        hint.textContent = left ? cardWords.hint : cardWords.unshared;
      },
    );
  };
  save.addEventListener("click", saveIt);
  send.addEventListener("click", shareIt);
  copy.addEventListener("click", () => {
    const byHand = (): void => {
      link.focus();
      link.select();
      hint.textContent = cardWords.select;
    };
    try {
      navigator.clipboard
        .writeText(playAt)
        .then(() => (hint.textContent = cardWords.copied), byHand);
    } catch {
      byHand();
    }
  });
  // Its keys are its own: the arrows turn the cards, Escape shuts it, and nothing reaches the game.
  window.addEventListener(
    "keydown",
    (event) => {
      if (box.hidden) return;
      event.stopImmediatePropagation();
      if (event.code === "Escape") close();
      else if (event.target !== link && event.code === "ArrowLeft") turn(-1);
      else if (event.target !== link && event.code === "ArrowRight") turn(1);
    },
    true,
  );
  box.addEventListener("click", (event) => {
    if (event.target === box) close();
  });
  const enter = (card: CardFacts): Promise<void> => {
    onOpen();
    const more = cards().list().length > 1;
    previous.hidden = !more;
    next.hidden = !more;
    box.hidden = false;
    shut.focus({ preventScroll: true });
    return show(card);
  };
  return {
    isOpen: () => !box.hidden,
    open(id) {
      const card = cards()
        .list()
        .find((one) => one.id === id);
      if (card !== undefined) void enter(card);
    },
    take(card, how) {
      void enter(card).then(how === "save" ? saveIt : shareIt);
    },
  };
}
