// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { guide } from "../src/guide.ts";
import {
  closeUp,
  createFirstScreen,
  drawFront,
  patience,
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
    expect(front.card(true, 0)).toBeNull();
    loaded();
    expect(front.card(true, 100)).toBe(closeUp);
    front.made(true, 1_000);
    expect(front.card(true, 1_000 + patience / 2)).toBe(closeUp);
    expect(byId("opening").dataset.stage).toBe("wait");
    expect(byId("opening-skip").textContent).toMatch(/dragons/u);
    expect(front.card(false, 9_000)).toBeNull();
    expect(byId("opening").hidden).toBe(true);
  });

  it("falls back on words only where there is no view, or the dragons never come", () => {
    const opening = createOpeningShow(false);
    const front = createFirstScreen(opening);
    front.made(true, 0);
    expect(front.card(true, patience + 1)).toBe(guide);
    front.made(false, 0);
    expect(front.card(true, 1)).toBe(guide);
    expect(opening.pending()).toBe(false);
    expect(byId("main").hasAttribute("data-opening")).toBe(false);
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
