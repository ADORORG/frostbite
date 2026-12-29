// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { fateSymbols } from "../src/rules/fate.ts";
import { gateWords, symbols } from "../src/ui/feed-words.ts";
import { createGatePanel, pastIn } from "../src/ui/gate.ts";
import { openingWords } from "../src/ui/town-words.ts";

// The Fate Gate's page on its own: the title card over the way in, moving with the picture's clock, and the panel under the hologram,
// pressed by keys and by pointer.

describe("the Fate Gate's panel", () => {
  it("moves along the symbols by arrow, Tab or the buttons either side, lets fate pick the one shown, or goes back; and offers no choosing one's own", () => {
    const hovered: number[] = [];
    const picked: number[] = [];
    let backs = 0;
    const gate = createGatePanel({
      at: 0,
      onBack: () => {
        backs += 1;
      },
      onHover: (symbol) => hovered.push(symbol),
      onPick: (symbol) => picked.push(symbol),
      wayIn: false,
    });
    expect(gate.root.dataset.stage).toBe("ready");
    expect(gate.skip()).toBe(false);
    expect(gate.hover()).toBe(0);
    for (const key of ["left", "up", "right", "down", "tab", "jump"])
      gate.key(key);
    expect(gate.hover()).toBe(1);
    expect(hovered).toContain(fateSymbols - 2);
    gate.key("enter");
    const [last, next] = gate.root.querySelectorAll<HTMLButtonElement>(".turn");
    next?.click();
    next?.click();
    last?.click();
    expect(gate.root.querySelector(".symbol-name")?.textContent).toBe(
      symbols[2]?.[1],
    );
    expect(gate.root.querySelector(".symbol-count")?.textContent).toBe(
      `3 / ${String(fateSymbols)}`,
    );
    [...gate.root.querySelectorAll("button")]
      .find((button) => button.textContent === gateWords.open)
      ?.click();
    gate.key("back");
    expect(picked).toEqual([1, 2]);
    expect(backs).toBe(1);
    expect(gate.root.textContent).not.toMatch(/choose your own/i);
  });

  it("plays its way in under the title on the picture's clock: WW3, its line, then the panel; any key skips it, and Enter only skips", () => {
    const picked: number[] = [];
    const panel = (at: number) =>
      createGatePanel({
        at,
        onBack: () => undefined,
        onHover: () => undefined,
        onPick: (symbol) => picked.push(symbol),
        wayIn: true,
      });
    const gate = panel(100);
    const stages = [0, 4, 6, 8, 10, 13, 15].map((t) => {
      gate.frame(100 + t);
      return gate.root.dataset.stage;
    });
    expect(stages).toEqual([
      "flight",
      "title",
      "huss",
      "raise",
      "wake",
      "turn",
      "ready",
    ]);
    expect(gate.started()).toBe(100);
    expect(gate.root.textContent).toContain(openingWords.kicker);
    expect(gate.root.textContent).toContain(openingWords.huss);
    const skipped = panel(200);
    skipped.frame(203);
    skipped.key("enter");
    expect(picked).toEqual([]);
    expect(skipped.root.dataset.stage).toBe("ready");
    expect(skipped.started()).toBe(203 - pastIn);
    skipped.key("enter");
    expect(picked).toEqual([0]);
    const moved = panel(300);
    moved.key("right");
    expect(moved.root.dataset.stage).toBe("ready");
    expect(moved.hover()).toBe(1);
  });
});
