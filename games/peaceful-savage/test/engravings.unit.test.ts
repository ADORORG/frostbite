// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { library } from "../src/script/books.ts";
import { engrave } from "../src/view/book/engravings.ts";
import { createOpenBook } from "../src/view/book/open-book.ts";
import { drawWords, penOn } from "../src/view/book/lettering.ts";
import { print } from "../src/view/book/print.ts";
import { drawing, noDrawing } from "./support/pen.ts";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the pictures in the books", () => {
  it("are every one cut in many fine lines inside a border, and none the same", () => {
    const { calls } = drawing();
    const pen = penOn(896, 1200);
    if (pen === null) throw new Error("no pen");
    const seen = new Map<string, number>();
    const pictures = new Set(
      library.flatMap(({ pages }) => pages.map(({ picture }) => picture)),
    );
    calls.length = 0;
    engrave(pen, 896, 1200, null);
    const bare = calls.length;
    for (const picture of pictures) {
      calls.length = 0;
      engrave(pen, 896, 1200, picture);
      expect(calls.filter((call) => call === "stroke").length).toBeGreaterThan(
        20,
      );
      expect(calls.length).toBeGreaterThan(bare);
      seen.set(picture, calls.length);
    }
    expect(pictures.size).toBeGreaterThanOrEqual(9);
    expect(new Set(seen.values()).size).toBe(pictures.size);
  });

  it("print every word of every page in its turn, and hang as prints on the walls", () => {
    const { written } = drawing();
    const book = createOpenBook();
    for (const one of library) {
      written.length = 0;
      book.show(one, 1, 0, 1, 3);
      const words = one.pages.flatMap((page) => page.words.split(" "));
      expect(written.filter((word) => word !== "").sort()).toEqual(
        [...words, ...one.title.split(" ")].sort(),
      );
      // Shown again, it is not drawn again.
      written.length = 0;
      book.show(one, 1, 1, 0.5, 3);
      expect(written).toEqual([]);
    }
    written.length = 0;
    print(0.9, 0.6, { words: "Hello there" });
    expect(written).toEqual(["Hello", "there"]);
    written.length = 0;
    print(0.5, 0.7, { picture: "tree" });
    expect(written.join("")).toBe("");
  });

  it("leave the page blank where nothing can be drawn", () => {
    noDrawing();
    const room = { from: 0.1, margin: 0.1, to: 0.9 };
    expect(drawWords("Hello", 1, room, () => undefined)).toBeNull();
  });
});
