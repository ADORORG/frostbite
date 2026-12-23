// @vitest-environment jsdom
import { readFile } from "node:fs/promises";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { creditLines, creditOf } from "../src/card/credit.ts";
import { attachLobby } from "../src/page/lobby.ts";
import { cardWords } from "../src/script/cards.ts";
import { credits } from "../src/script/credits.ts";
import { kit } from "../src/script/kit.ts";
import { dragons } from "../src/view/dragons/catalog.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";

// The credit the Creator Kit asks for is where a player can find it, word for word.
beforeEach(loadPage);

describe("the credit to Pocket Dragons", () => {
  it("is given in full after the end, and in short on the carousel, before anybody plays", () => {
    for (const line of Object.values(kit))
      expect(credits.thanks).toContain(line);
    attachLobby(vi.fn());
    expect(byId("lobby-credit").textContent).toBe(
      "Pocket Dragons community project. Not an official Pocket Dragons product.",
    );
  });

  it("is on a card of any dragon, with the maker of Blinky and Pinky on theirs", () => {
    for (const { id } of dragons) {
      const { context, texts } = recorder();
      creditLines(context, id, 500, 1_336, "sans-serif");
      expect(texts).toEqual([...creditOf(id)]);
      expect(texts[0]).toBe(cardWords.credit);
      expect(texts.join(" ").includes(kit.makers), id).toBe(
        id === "blinky" || id === "pinky",
      );
    }
  });

  it("goes out with the game, with the identity of every model it uses", async () => {
    const notices = await readFile("assets/third-party-notices.txt", "utf8");
    for (const words of ["Blinky and Pinky are by Godwin", kit.artwork])
      expect(notices).toContain(words);
    expect(notices.match(/^ {2}[0-9a-f]{64}$/gmu)).toHaveLength(dragons.length);
  });
});
