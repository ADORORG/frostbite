// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setOf } from "../src/card/facts.ts";
import { sizes } from "../src/card/shapes.ts";
import { createCardPanel } from "../src/page/card-panel.ts";
import {
  createCardMaker,
  flightMs,
  hugMs,
  middleOf,
  settleMs,
  showMs,
} from "../src/page/cards.ts";
import type { News } from "../src/rules/types.ts";
import {
  cardFor,
  flyingCard,
  panelCopy,
  showCard,
} from "../src/script/cards.ts";
import { cardsOf } from "./support/cards.ts";
import { byId, loadPage, pointer } from "./support/dom.ts";
import { drawing, noDrawing } from "./support/pen.ts";
import { led } from "./support/states.ts";

const news = (kind: News["kind"], detail = ""): News => ({
  detail,
  kind,
  tick: 1,
});

const settled = () => new Promise((done) => setTimeout(done, 0));

beforeEach(loadPage);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the words on a share card", () => {
  it("has a card for Sparky, each of the family found, the tower, the whole garden, the drawer, the jackets and the lit tree", () => {
    const state = led();
    for (const kind of ["sparky", "tower", "drawer", "jackets", "lit"] as const)
      expect(cardFor(news(kind), state)?.title).toMatch(/\w/);
    for (const hero of ["ali", "heerah", "kai", "zora"])
      expect(cardFor(news("found", hero), state)?.line).toMatch(/learning/);
    expect(cardFor(news("found", "nobody"), state)).toBeNull();
    expect(cardFor(news("bloomed", "0"), state)).toBeNull();
    expect(
      cardFor(news("bloomed", "2"), { ...state, garden: [2, 2, 2] })?.title,
    ).toBe("Zora's garden blooms");
    expect(cardFor(news("plasma"), state)).toBeNull();
    expect(cardFor(news("joined"), state)).toBeNull();
  });

  it("numbers every card there is in one set", () => {
    const state = led({ garden: [2, 2, 2] });
    const ids = [
      ...(
        ["sparky", "tower", "drawer", "jackets", "lit", "bloomed"] as const
      ).map((kind) => cardFor(news(kind), state)?.id),
      ...["ali", "heerah", "kai", "zora"].flatMap((hero) => [
        cardFor(news("found", hero), state)?.id,
        cardFor(news("made", hero), state)?.id,
      ]),
      showCard.id,
      flyingCard.id,
    ];
    expect([...ids].sort()).toEqual([...setOf].sort());
  });
});

describe("making share cards", () => {
  it("takes a picture a moment after a turning point (the lit tree three times: the big hug, the show, and lifting off), and none for small news", () => {
    drawing();
    const maker = createCardMaker();
    const state = led({ lead: "zora" });
    maker.hear(news("plasma"), state, 0);
    maker.hear(news("sparky"), state, 0);
    maker.hear(news("lit"), state, 100);
    const screen = document.createElement("canvas");
    expect(maker.snap(screen, settleMs - 1)).toBeNull();
    const filmed: string[] = [];
    const alone = (hero: string) => {
      filmed.push(hero);
      return document.createElement("canvas");
    };
    const first = maker.snap(screen, settleMs, alone);
    expect(first?.facts.words.title).toBe("Sparky is found");
    expect(first?.facts.lead).toBe("zora");
    expect(maker.snap(screen, settleMs + 1)).toBeNull();
    const titles = [hugMs, showMs, flightMs].map((after) => {
      expect(maker.snap(null, 100 + after - 1, alone)).toBeNull();
      return maker.snap(null, 100 + after, alone)?.facts.words.title;
    });
    expect(titles).toEqual([
      "The tree is lit",
      "The family sings",
      "The family flies",
    ]);
    // Whoever leads stands on their card; a card of the whole family is the photograph itself. One back does for all.
    expect(filmed).toEqual(["zora"]);
    expect(maker.cards()).toHaveLength(4);
    expect(new Set(maker.cards().map(({ faces }) => faces.back)).size).toBe(1);
    maker.clear();
    expect(maker.cards()).toHaveLength(0);
    maker.hear(news("found", "kai"), { ...state, lead: null }, 0);
    expect(maker.snap(screen, settleMs)?.facts.hero).toBe("kai");
  });

  it("cuts the middle out of the screen, so nobody is squeezed, and keeps what it paints in the page's own memory", () => {
    expect(middleOf({ height: 900, width: 1_600 })).toEqual([0, 0, 1_600, 900]);
    expect(middleOf({ height: 900, width: 2_000 })).toEqual([
      200, 0, 1_600, 900,
    ]);
    expect(middleOf({ height: 2_000, width: 1_600 })).toEqual([
      0, 550, 1_600, 900,
    ]);
    drawing();
    const maker = createCardMaker();
    maker.hear(news("sparky"), led(), 0);
    const card = maker.snap(document.createElement("canvas"), settleMs);
    const asked = vi.mocked(HTMLCanvasElement.prototype.getContext);
    const kept = asked.mock.contexts.filter(
      (_, at) =>
        JSON.stringify(asked.mock.calls[at]) ===
        JSON.stringify(["2d", { willReadFrequently: true }]),
    );
    for (const picture of [card?.photo, card?.faces.front, card?.faces.back])
      expect(kept).toContain(picture);
  });

  it("takes no picture where there is no canvas to draw on", () => {
    noDrawing();
    const maker = createCardMaker();
    maker.hear(news("sparky"), led(), 0);
    expect(maker.snap(null, settleMs)).toBeNull();
  });
});

describe("the share card panel", () => {
  it("opens on the newest card, turns through them, and changes shape", () => {
    drawing();
    const panel = createCardPanel();
    panel.open([]);
    expect(panel.isOpen()).toBe(false);
    panel.open(cardsOf(["Sparky is found", "Kai is found", "The tree is lit"]));
    expect(panel.isOpen()).toBe(true);
    expect(byId("card-count").textContent).toBe("3 of 3");
    expect(byId<HTMLButtonElement>("card-next").disabled).toBe(true);
    expect(byId<HTMLImageElement>("card-image").alt).toContain(
      "The tree is lit. A line. Number ",
    );
    byId("card-previous").click();
    byId("card-previous").click();
    expect(byId("card-count").textContent).toBe("1 of 3");
    expect(byId<HTMLButtonElement>("card-previous").disabled).toBe(true);
    byId("card-next").click();
    expect(byId("card-count").textContent).toBe("2 of 3");
    const story = document.querySelector<HTMLButtonElement>(
      'button[data-shape="story"]',
    );
    story?.click();
    expect(story?.getAttribute("aria-pressed")).toBe("true");
    expect(byId("card-title").textContent).toBe(panelCopy.yours);
    expect(byId("card-hint").textContent).toBe(panelCopy.hint[0]);
    expect(byId("card-panel").dataset.fresh).toBe("false");
    byId("card-close").click();
    expect(panel.isOpen()).toBe(false);
    panel.close();
  });

  it("turns a card over at a tap, tips it toward the pointer, and lays it flat for the other shapes", () => {
    drawing();
    const panel = createCardPanel();
    panel.open(cardsOf(["Kai is found", "Zora is found"]));
    const card = byId("card-turner");
    const turn = () => card.style.getPropertyValue("--turn");
    expect(turn()).toBe("0deg");
    expect(card.style.getPropertyValue("--wide")).toBe(
      String(sizes.card[0] / sizes.card[1]),
    );
    card.click();
    expect(turn()).toBe("180deg");
    byId("card-turn").click();
    expect(turn()).toBe("360deg");
    const holder = byId("card-holder");
    holder.getBoundingClientRect = () => new DOMRect(0, 0, 100, 200);
    pointer(holder, "pointermove", { x: 100, y: 0 });
    expect(turn()).toBe("376deg");
    expect(card.style.getPropertyValue("--tip")).toBe("8.0deg");
    pointer(holder, "pointerleave");
    expect(turn()).toBe("360deg");
    card.click();
    // Another card, or another shape, shows its front.
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowLeft" }));
    expect(byId("card-count").textContent).toBe("1 of 2");
    expect(turn()).toBe("720deg");
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowRight" }));
    expect(byId("card-count").textContent).toBe("2 of 2");
    card.click();
    document
      .querySelector<HTMLButtonElement>('button[data-shape="square"]')
      ?.click();
    expect(turn()).toBe("1080deg");
    card.click();
    pointer(holder, "pointermove", { x: 100, y: 0 });
    expect(turn()).toBe("1080deg");
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }));
    expect(panel.isOpen()).toBe(false);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowLeft" }));
    expect(byId("card-count").textContent).toBe("2 of 2");
  });

  it("tries a download, and says how to save the picture by hand when the frame forbids it", async () => {
    drawing();
    const clicked = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const panel = createCardPanel();
    panel.open(cardsOf(["Kai's tower stands"]));
    byId("card-download").click();
    expect(clicked).toHaveBeenCalledOnce();
    await settled();
    expect(byId("card-hint").textContent).toBe(panelCopy.saved[0]);
    // What to do by hand is said large.
    expect(byId("card-panel").dataset.byhand).toBe("true");
  });

  it("shares the card where the browser can, and says so where it cannot", async () => {
    drawing();
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (done) => {
        done(new Blob(["card"], { type: "image/png" }));
      },
    );
    const panel = createCardPanel();
    panel.open(cardsOf(["The jackets are woven"]));
    const share = async (): Promise<string> => {
      byId("card-share").click();
      await settled();
      return byId("card-hint").textContent;
    };
    const number = (): string => byId<HTMLImageElement>("card-image").alt;
    const first = number();
    // The picture stays as it is, for it is the one about to be pressed.
    expect(await share()).toBe(panelCopy.blocked[0]);
    expect(number()).toBe(first);
    const shared = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { canShare: () => true, share: shared });
    expect(await share()).toBe(panelCopy.shared[0]);
    expect(shared).toHaveBeenCalledOnce();
    expect(byId("card-panel").dataset.byhand).toBe("false");
    expect(number()).not.toBe(first);
    // Thought better of by the player, nothing is said; stopped by the frame, how to do it by hand.
    const no = (name: string) => () =>
      Promise.reject(new DOMException("no", name));
    Object.assign(navigator, { share: no("AbortError") });
    expect(await share()).toBe(panelCopy.shared[0]);
    Object.assign(navigator, { share: no("NotAllowedError") });
    expect(await share()).toBe(panelCopy.blocked[0]);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
      done(null),
    );
    expect(await share()).toBe(panelCopy.blocked[0]);
    // An answer that comes after the card is put down is nobody's.
    byId("card-share").click();
    panel.close();
    await settled();
    expect(panel.isOpen()).toBe(false);
  });

  it("lets a press held on the picture bring the phone's own menu, which the page switches off everywhere else", () => {
    const styles = readFileSync(
      join(import.meta.dirname, "../cards.css"),
      "utf8",
    );
    expect(styles).toMatch(
      /body main \.card-face \{\s*-webkit-touch-callout: default;/u,
    );
  });

  it("says so when the browser cannot draw a card", () => {
    noDrawing();
    const panel = createCardPanel();
    panel.open(cardsOf(["Mama is found"]));
    expect(byId("card-hint").textContent).toBe(
      "This browser could not draw the card.",
    );
  });
});
