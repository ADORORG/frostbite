// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { factsOf, setOf } from "../src/card/facts.ts";
import { sizes } from "../src/card/shapes.ts";
import { createCardPanel } from "../src/page/card-panel.ts";
import {
  type Card,
  createCardMaker,
  flightMs,
  hugMs,
  settleMs,
  showMs,
} from "../src/page/cards.ts";
import type { News } from "../src/rules/types.ts";
import { cardFor, flyingCard, showCard } from "../src/script/cards.ts";
import { byId, loadPage, pointer } from "./support/dom.ts";
import { drawing, noDrawing } from "./support/pen.ts";
import { led } from "./support/states.ts";

const news = (kind: News["kind"], detail = ""): News => ({
  detail,
  kind,
  tick: 1,
});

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

  it("takes no picture where there is no canvas to draw on", () => {
    noDrawing();
    const maker = createCardMaker();
    maker.hear(news("sparky"), led(), 0);
    expect(maker.snap(null, settleMs)).toBeNull();
  });
});

describe("the share card panel", () => {
  const cardsOf = (titles: readonly string[]): Card[] =>
    titles.map((title) => ({
      faces: {
        back: document.createElement("canvas"),
        front: document.createElement("canvas"),
      },
      facts: factsOf(led(), { id: "kai", line: "A line.", title }),
      photo: document.createElement("canvas"),
    }));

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
    expect(byId("card-hint").textContent).toContain("press and hold");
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

  it("tries a download, and says how to save the picture by hand when the frame forbids it", () => {
    drawing();
    const clicked = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const panel = createCardPanel();
    panel.open(cardsOf(["Kai's tower stands"]));
    byId("card-download").click();
    expect(clicked).toHaveBeenCalledOnce();
    expect(byId("card-hint").textContent).toContain("If nothing was saved");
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
    byId("card-share").click();
    expect(byId("card-hint").textContent).toContain("Sharing is not offered");
    const shared = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { canShare: () => true, share: shared });
    byId("card-share").click();
    await Promise.resolve();
    await Promise.resolve();
    expect(shared).toHaveBeenCalledOnce();
    expect(byId("card-hint").textContent).toContain("Shared");
    Object.assign(navigator, { share: () => Promise.reject(new Error("no")) });
    byId("card-share").click();
    await Promise.resolve();
    await Promise.resolve();
    expect(byId("card-hint").textContent).toContain("press and hold");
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
