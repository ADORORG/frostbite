// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { piecesOf, writeWithCaps } from "../src/page/keycaps.ts";
import { nearLines, type Prompt } from "../src/script/nearby.ts";

// The key to press, picked out of what the dragon says as a round button.
const caps = (text: string): string[] =>
  piecesOf(text)
    .filter((piece) => piece.cap)
    .map((piece) => piece.text);

describe("the keys in the words", () => {
  it("are found, and nothing else is taken for one", () => {
    expect(
      caps("There it is! Press E and I'll lift it, nice and easy."),
    ).toEqual(["E"]);
    expect(caps("Hold Space and Shift to fly over.")).toEqual([
      "Space",
      "Shift",
    ]);
    expect(caps("Hold Fire to burn them, or tap Roll.")).toEqual([
      "Fire",
      "Roll",
    ]);
    expect(caps("Fire! A big one. I saw it.")).toEqual([]);
    const text = "Laser eyes! Hold F to burn them, or press C to roll past.";
    expect(
      piecesOf(text)
        .map((piece) => piece.text)
        .join(""),
    ).toBe(text);
  });

  it("are in every line that says what to press", () => {
    for (const { first } of Object.values<Prompt>(nearLines))
      expect(caps(first.text).length, first.text).toBeGreaterThan(0);
  });

  it("come out as buttons, whole from their first letter, as the words are typed", () => {
    const into = document.createElement("p");
    writeWithCaps(into, "Press Space to hop", 7);
    expect(into.querySelector("kbd")?.textContent).toBe("Space");
    expect(into.textContent).toBe("Press Space");
    writeWithCaps(into, "Press Space to hop");
    expect(into.textContent).toBe("Press Space to hop");
    expect(into.querySelector("kbd")?.className).toContain("wide");
    writeWithCaps(into, "");
    expect(into.childNodes).toHaveLength(0);
  });
});
