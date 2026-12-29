// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { cardFor, type CardFacts } from "../src/card/facts.ts";
import { createAlbum } from "../src/page/share.ts";
import { startRun } from "../src/rules/state.ts";
import { type CardId, cardWords, lineOf, playAt } from "../src/script/cards.ts";
import { byId, loadPage } from "./support/dom.ts";

// The album the players' cards are shown to a friend from: one card at a time, to save, to share or to send with the link; and what it says
// where the frame allows none of that.
beforeEach(loadPage);
const factsOf = (id: CardId): CardFacts => {
  const card = cardFor(id, startRun(2), { dragon: "ice", outfit: "street" });
  if (card === null) throw new Error(`no card ${id}`);
  return card;
};
const settle = async (): Promise<void> => {
  for (let k = 0; k < 6; k += 1) await Promise.resolve();
};

describe("showing a card to a friend", () => {
  const album = (ids: readonly CardId[] = ["swift", "hopper"]) => {
    const list = ids.map((id) => factsOf(id));
    const drawn = {
      toBlob: (give: (blob: Blob | null) => void) => give(new Blob(["x"])),
      toDataURL: () => "data:image/png;base64,AA==",
    } as unknown as HTMLCanvasElement;
    const cards = {
      faces: () => [],
      adopt: vi.fn(),
      latest: () => undefined,
      list: () => list,
      shown: () => undefined,
      // (One of them this device cannot draw.)
      copy: vi.fn((card: CardFacts) =>
        Promise.resolve(card.id === "blade-roll" ? null : drawn),
      ),
      picture: () => Promise.resolve(drawn),
      taken: vi.fn(),
      titleOf: (id: string) => id,
      win: vi.fn(),
    };
    const opened = vi.fn();
    const closed = vi.fn();
    return {
      album: createAlbum(() => cards, opened, closed),
      cards,
      closed,
      opened,
    };
  };
  const press = (code: string): void =>
    void window.dispatchEvent(
      new KeyboardEvent("keydown", { cancelable: true, code }),
    );

  it("shows one at a time, turned with the buttons and the keys, and shuts", async () => {
    const { album: open, closed, opened } = album();
    open.open("sky-garden");
    expect(open.isOpen()).toBe(false);
    open.open("swift");
    await settle();
    expect(open.isOpen()).toBe(true);
    expect(opened).toHaveBeenCalledOnce();
    const image = byId<HTMLImageElement>("album-image");
    expect(image.alt).toContain(lineOf("swift"));
    byId("album-next").click();
    await settle();
    expect(image.alt).toContain(lineOf("hopper"));
    press("ArrowLeft");
    await settle();
    expect(image.alt).toContain(lineOf("swift"));
    press("ArrowRight");
    byId("album-previous").click();
    press("KeyQ");
    press("Escape");
    expect(open.isOpen()).toBe(false);
    expect(closed).toHaveBeenCalledOnce();
    press("Escape");
    expect(closed).toHaveBeenCalledOnce();
    open.open("swift");
    byId("album").click();
    expect(open.isOpen()).toBe(false);
  });

  it("shows no picture of a card that cannot be drawn", async () => {
    const { album: open } = album(["blade-roll"]);
    open.open("blade-roll");
    await settle();
    expect(byId("album-image").hidden).toBe(true);
  });

  it("saves the picture, copies the link and shares, and says how by hand when it may not", async () => {
    const share = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: share,
    });
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const { album: open } = album(["swift"]);
    const hint = byId("album-hint");
    byId("album-save").click();
    byId("album-share").click();
    expect(click).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
    open.open("swift");
    await settle();
    expect(byId("album-next").hidden).toBe(true);
    byId("album-save").click();
    expect(click).toHaveBeenCalledOnce();
    expect(hint.textContent).toBe(cardWords.saved);
    byId("album-share").click();
    await settle();
    expect(hint.textContent).toBe(cardWords.shared);
    share.mockRejectedValueOnce(new DOMException("no", "AbortError"));
    byId("album-share").click();
    await settle();
    expect(hint.textContent).toBe(cardWords.hint);
    share.mockRejectedValueOnce(new DOMException("no", "NotAllowedError"));
    byId("album-share").click();
    await settle();
    expect(hint.textContent).toBe(cardWords.unshared);
    byId("album-copy").click();
    await settle();
    expect(writeText).toHaveBeenCalledWith(playAt);
    expect(hint.textContent).toBe(cardWords.copied);
    writeText.mockRejectedValueOnce(new Error("no"));
    byId("album-copy").click();
    await settle();
    expect(hint.textContent).toBe(cardWords.select);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    hint.textContent = "";
    byId("album-copy").click();
    expect(hint.textContent).toBe(cardWords.select);
    Reflect.deleteProperty(navigator, "share");
  });

  it("saves or shares a card that is held up as soon as it is asked to, with its picture there to press and hold", async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>(() =>
      Promise.resolve(),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    // Where nothing can be shared there is the link, and nothing breaks.
    const bare = album(["swift"]);
    bare.album.take(factsOf("sky-garden"), "share");
    await settle();
    expect(bare.album.isOpen()).toBe(true);
    expect(byId("album-hint").textContent).toBe(cardWords.hint);
    press("Escape");
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: share,
    });
    loadPage();
    click.mockClear();
    const { album: open, cards } = album(["swift"]);
    const won = factsOf("kart-time");
    open.take(won, "save");
    await settle();
    expect(open.isOpen()).toBe(true);
    expect(cards.copy).toHaveBeenCalledWith(won);
    expect(byId<HTMLImageElement>("album-image").alt).toContain(
      lineOf("kart-time"),
    );
    expect(click).toHaveBeenCalledOnce();
    expect(byId("album-hint").textContent).toBe(cardWords.saved);
    press("Escape");
    open.take(won, "share");
    await settle();
    expect(share).toHaveBeenCalledOnce();
    // The picture itself goes, not only the words.
    expect(share.mock.calls[0]?.[0].files?.[0]?.name).toContain("kart-time");
    press("Escape");
    Reflect.deleteProperty(navigator, "share");
  });

  it("gives another copy each time a card is shown, and again as soon as one is saved or sent", async () => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: vi.fn(() => Promise.resolve()),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    const { album: open, cards } = album(["swift"]);
    open.open("swift");
    await settle();
    expect(cards.copy).toHaveBeenCalledTimes(1);
    expect(cards.taken).not.toHaveBeenCalled();
    byId("album-save").click();
    await settle();
    expect(cards.taken).toHaveBeenCalledTimes(1);
    expect(cards.copy).toHaveBeenCalledTimes(2);
    // What was said about saving it stays.
    expect(byId("album-hint").textContent).toBe(cardWords.saved);
    byId("album-share").click();
    await settle();
    expect(cards.taken).toHaveBeenCalledTimes(2);
    expect(cards.copy).toHaveBeenCalledTimes(3);
  });
});
