// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import { createOverlay, roomFor, toastMs } from "../src/page/overlay.ts";
import { things } from "../src/rules/things.ts";
import type { News } from "../src/rules/types.ts";
import { library } from "../src/script/books.ts";
import { readingWords, seatedWords } from "../src/script/prompts.ts";
import type { Look } from "../src/view/reading.ts";
import { byId, loadPage } from "./support/dom.ts";
import { led } from "./support/states.ts";

const news = (kind: string, detail = "", tick = 1): News =>
  ({ detail, kind, tick }) as News;

beforeEach(loadPage);

describe("the prompt and the toasts over the screen", () => {
  it("names what the act key would do, and shows a toast for a while", () => {
    const overlay = createOverlay(() => "E");
    const state = led({ x: 0, z: 4_600 });
    const prompt = byId("prompt");
    overlay.show(state, 0);
    expect(prompt.textContent).toBe("E Touch the ancestor tree");
    expect(prompt.querySelector("kbd")?.textContent).toBe("E");
    expect(prompt.dataset.over).toBe("false");
    // It hangs over the thing where that is in the picture, never off its edge nor down where the family talks.
    overlay.show(state, 0, null, { x: 0.4, y: 0.35 });
    expect(prompt.dataset.over).toBe("true");
    expect([prompt.style.left, prompt.style.top]).toEqual(["40%", "35%"]);
    overlay.show(state, 0, null, { x: 0.99, y: 0.95 });
    expect([prompt.style.left, prompt.style.top]).toEqual(["84%", "60%"]);
    overlay.show(led({ x: -9_000, z: -25_000 }), 0, null, { x: 0.5, y: 0.5 });
    expect(prompt.textContent).toBe("");
    expect(prompt.dataset.over).toBe("false");
    expect(prompt.style.left).toBe("");
    overlay.hear({ detail: "", kind: "sparky", tick: 1 }, 100);
    overlay.show(state, 200);
    expect(byId("toast").textContent).toContain("Sparky");
    overlay.hear({ detail: "", kind: "plasma", tick: 2 }, 300);
    overlay.show(state, 100 + toastMs - 1);
    expect(byId("toast").textContent).toContain("Sparky");
    // Under a badge just earned it is that badge's line, and the two are read before anybody talks.
    expect(overlay.captions()).toBe(false);
    const badge = document.createElement("div");
    badge.className = "badge-reveal badge-small";
    document.body.append(badge);
    expect(overlay.captions()).toBe(true);
    overlay.show(state, 100 + toastMs);
    expect(byId("toast").textContent).toBe("");
    // The badge is read whether or not it has a line, and what hangs over a thing hangs below it.
    expect(overlay.captions()).toBe(true);
    const near = led({ x: 9_100, z: 5_950 });
    Object.defineProperty(byId("stage"), "offsetHeight", { value: 400 });
    const high = (): string => {
      overlay.show(near, 9_000, null, { x: 0.5, y: 0.1 });
      expect(byId("prompt").dataset.over).toBe("true");
      return byId("prompt").style.top;
    };
    expect(high()).toBe("24%");
    const words = document.createElement("div");
    words.className = "badge-words";
    words.getBoundingClientRect = () => new DOMRect(0, 40, 300, 132);
    badge.append(words);
    expect(high()).toBe("45%");
    badge.remove();
    expect(overlay.captions()).toBe(false);
    expect(high()).toBe("24%");
  });
});

describe("where the prompt may hang", () => {
  it("is clear of the box the family talks in, at the foot or at the top, and as it was where there is none", () => {
    expect(roomFor(null, 32, 500)).toEqual([0.24, 0.6]);
    expect(roomFor({ high: 0, top: 0 }, 0, 0)).toEqual([0.24, 0.6]);
    // At the foot of a small picture, it stays over it.
    expect(roomFor({ high: 80, top: 250 }, 32, 500)).toEqual([0.24, 0.484]);
    // At the top, it goes under it, however low that is.
    const [least, most] = roomFor({ high: 80, top: 160 }, 32, 520);
    expect(least * 520 - 32).toBeGreaterThan(240);
    expect(most).toBe(0.75);
    expect(roomFor({ high: 90, top: 60 }, 40, 220)[0]).toBe(0.75);
    // Under the toast, wherever a badge has moved that to.
    expect(roomFor(null, 32, 500, 200)).toEqual([0.48, 0.6]);
    expect(roomFor(null, 32, 500, 40)).toEqual([0.24, 0.6]);
  });
});

describe("the lines over the screen while something is looked at", () => {
  it("say what turns the page and what puts the book back, and give its words to be read out", () => {
    const overlay = createOverlay(() => "E");
    const state = led({ x: 9_100, z: 5_950 });
    const look = (book: number, opening: number): Look => ({
      at: { book, opening, turned: 1 },
      near: 1,
      since: 1,
    });
    const last = (library[0]?.pages.length ?? 1) - 1;
    overlay.show(state, 0, look(0, 0));
    expect(byId("prompt").textContent).toBe(`E ${readingWords.more}`);
    const page = byId("reading").textContent;
    expect(page).toContain(library[0]?.title);
    expect(page).toContain(library[0]?.pages[0]?.words);
    overlay.show(state, 0, look(0, last));
    expect(byId("prompt").textContent).toBe(`E ${readingWords.last}`);
    // A book that is not there reads as nothing, and breaks nothing.
    overlay.show(state, 0, look(99, 0));
    expect(byId("reading").textContent).toBe(". ");
    overlay.show(state, 0);
    expect(byId("reading").textContent).toBe("");
    // Sat on a chair of the porch, it keeps to its own place.
    const chair = things.findIndex(({ id }) => id === "porchchair");
    const { x = 0, z = 0 } = things[chair] ?? {};
    const near = led({ tick: 9, x, z: z - 700 });
    overlay.show(near, 0);
    const sat = { ...near, news: news("thing", String(chair), 10), tick: 10 };
    overlay.show(sat, 0, null, { x: 0.5, y: 0.4 });
    expect(byId("prompt").textContent).toBe(`E ${seatedWords.seat}`);
    expect(byId("prompt").dataset.over).toBe("false");
  });
});
