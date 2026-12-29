// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { guide } from "../src/guide.ts";
import {
  beginAt,
  closeUp,
  createFirstScreen,
  drawFront,
  patience,
  toBegin,
} from "../src/page/first-screen.ts";
import { createOpeningShow } from "../src/page/opening.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";

// What fills the screen before a run: the opening's first picture and never a card of words, unless there is no view to play an opening in.
beforeEach(loadPage);

const loaded = (): void => {
  const still = byId("opening-still");
  Object.defineProperties(still, {
    complete: { value: true },
    naturalHeight: { value: 720 },
    naturalWidth: { value: 1_680 },
  });
};

describe("the first screen", () => {
  it("is the close-up from the first moment, with no words over it, until something else is there", () => {
    const opening = createOpeningShow(false);
    const front = createFirstScreen(opening);
    // Before the picture is here the page's own dark ground is all there is.
    expect(front.card(true, false, 0)).toBeNull();
    loaded();
    expect(front.card(true, false, 100)).toBe(closeUp);
    front.made(true, 1_000);
    expect(front.card(true, false, 1_000 + patience / 2)).toBe(closeUp);
    expect(byId("opening").dataset.stage).toBe("wait");
    expect(byId("opening-skip").textContent).toMatch(/dragons/u);
    expect(front.card(false, false, 9_000)).toBeNull();
    expect(byId("opening").hidden).toBe(true);
  });

  it("falls back on words only where there is no view, or the dragons never come", () => {
    const opening = createOpeningShow(false);
    const front = createFirstScreen(opening);
    front.made(true, 0);
    expect(front.card(true, false, patience + 1)).toBe(guide);
    front.made(false, 0);
    expect(front.card(true, false, 1)).toBe(guide);
    expect(opening.pending()).toBe(false);
    expect(byId("main").hasAttribute("data-opening")).toBe(false);
  });

  it("says how to begin while the carousel waits, between its arrows or above its card", () => {
    const front = createFirstScreen(createOpeningShow(true));
    const card = front.card(false, true, 0);
    expect(card).toEqual(toBegin());
    // The same card every frame, so that it is drawn once and not sixty times a second.
    expect(front.card(false, true, 16)).toBe(card);
    const box = (id: string, left: number, top: number, size: number): void => {
      byId(id).getBoundingClientRect = () => new DOMRect(left, top, size, size);
    };
    box("screen", 10, 50, 800);
    box("lobby-prev", 200, 380, 50);
    box("lobby-next", 350, 380, 50);
    expect(beginAt(800, 450)).toEqual({ upright: false, x: 290, y: 355 });
    const pane = document.querySelector(".lobby-card");
    if (pane === null) throw new Error("no card");
    pane.getBoundingClientRect = () => new DOMRect(20, 500, 360, 250);
    expect(beginAt(390, 740)).toEqual({ upright: true, x: 195, y: 428 });
    const wide = recorder();
    drawFront(wide.context, 800, 450, toBegin());
    expect(wide.fills).toHaveLength(2);
    const tall = recorder();
    drawFront(tall.context, 390, 740, toBegin());
    expect(tall.fills).toHaveLength(1);
  });

  // The platform watches every canvas that is not marked as decoration, and nothing it watches may move as a run starts.
  it("has one canvas that is the game's screen, and every other is decoration", () => {
    const watched = [...document.querySelectorAll("canvas")].filter(
      (canvas) => canvas.getAttribute("aria-hidden") !== "true",
    );
    expect(watched.map((canvas) => canvas.id)).toEqual(["screen"]);
  });

  it("is drawn filling the screen from its middle, as the page shows it", () => {
    const drawImage = vi.fn();
    const surface = { drawImage } as never;
    drawFront(surface, 400, 400, closeUp);
    expect(drawImage).not.toHaveBeenCalled();
    loaded();
    drawFront(surface, 400, 400, closeUp);
    const [, x, y, w, h] = drawImage.mock.calls[0] ?? [];
    expect([x, y, w, h].map((n) => Math.round(Number(n)))).toEqual([
      -267, 0, 933, 400,
    ]);
    const words = recorder();
    drawFront(words.context, 400, 300, guide);
    expect(words.fills.length).toBeGreaterThan(3);
  });
});
