// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import type { EffectName } from "../src/audio.ts";
import { createDealer, dealtMs } from "../src/page/card-deal.ts";
import { armedMs, createCardPanel, hopMs } from "../src/page/card-panel.ts";
import {
  createCardMaker,
  flightMs,
  hugMs,
  posed,
  settleMs,
} from "../src/page/cards.ts";
import { createDealing } from "../src/page/dealing.ts";
import { panelCopy } from "../src/script/cards.ts";
import { freshPages, hidden, news, press } from "./support/aside.ts";
import { cardsOf } from "./support/cards.ts";
import { byId } from "./support/dom.ts";
import { led } from "./support/states.ts";

freshPages();

// Every card a player wins comes up before them as it is won, to be looked at, shared or saved there and then. Each way one could be missed
// is here.
const table = () => {
  let time = 1_000;
  const heard: EffectName[] = [];
  const chosen = { up: true };
  const bump = vi.fn();
  const maker = createCardMaker();
  const panel = createCardPanel({
    now: () => time,
    showCards: (on) => (chosen.up = on),
    up: () => chosen.up,
  });
  const dealing = createDealing({
    bump,
    cards: maker,
    panel,
    sfx: (effect) => heard.push(effect),
    up: () => chosen.up,
  });
  return {
    bump,
    chosen,
    dealing,
    give: (...titles: string[]) => {
      for (const card of cardsOf(titles)) dealing.give(card);
    },
    heard,
    maker,
    // A frame with nothing it would talk over, some time on: the title of the card that is up, if one is.
    on: (ms = 16, quiet = true, playing = true): string => {
      time += ms;
      dealing.frame(quiet, playing);
      if (!panel.isOpen()) return "";
      return byId<HTMLImageElement>("card-image").alt.split(". ")[0] ?? "";
    },
    panel,
  };
};
const label = (): string => byId("card-close").textContent;

describe("a card just won", () => {
  it("comes up by itself, once nobody is in the middle of anything, with Share and Save beside it", () => {
    const { bump, give, heard, on, panel } = table();
    expect(on()).toBe("");
    give("Kai is found");
    expect(on(5_000, false)).toBe("");
    expect(on()).toBe("Kai is found");
    expect(heard).toEqual(["card"]);
    expect(byId("card-title").textContent).toBe(panelCopy.fresh);
    expect(byId("card-panel").dataset.fresh).toBe("true");
    expect(label()).toBe("E Keep playing");
    for (const id of ["card-share", "card-download", "card-turn"])
      expect(hidden(id)).toBe(false);
    expect(hidden("card-onward")).toBe(true);
    // Nothing else is dealt over it, and once it is put down it is in the backpack.
    expect(on(armedMs)).toBe("Kai is found");
    expect(bump).not.toHaveBeenCalled();
    byId("card-close").click();
    expect(panel.isOpen()).toBe(false);
    expect(bump).toHaveBeenCalledOnce();
    expect(on()).toBe("");
  });

  it("is not put down unseen by a press already on its way, nor shared by one", () => {
    const { give, on } = table();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    give("Kai is found");
    on();
    const all = (): void => {
      for (const code of ["KeyE", "Enter", "Space", "Escape"]) press(code);
      byId("card-close").click();
      byId("card-download").click();
    };
    all();
    expect(on(armedMs - 100)).toBe("Kai is found");
    all();
    expect(click).not.toHaveBeenCalled();
    // Space jumps, so it is not heard for longer still.
    expect(on(200)).toBe("Kai is found");
    press("Space");
    expect(on(hopMs)).toBe("Kai is found");
    press("Space");
    expect(on()).toBe("");
  });

  it("takes every key for itself, and turns over with the arrows", () => {
    const { give, on } = table();
    const reached = vi.fn();
    window.addEventListener("keydown", reached);
    give("Kai is found");
    on();
    on(hopMs);
    const turn = () =>
      byId("card-turner").style.getPropertyValue("--turn").replace("deg", "");
    const flat = Number(turn());
    press("ArrowRight");
    expect(Number(turn())).toBe(flat + 180);
    press("ArrowLeft");
    expect(Number(turn())).toBe(flat + 360);
    press("KeyP");
    press("KeyE", { repeat: true });
    expect(reached).not.toHaveBeenCalled();
    // On another of its buttons, Enter is that button's own; and Tab goes from one to the next.
    byId("card-turn").focus();
    expect(press("Enter").defaultPrevented).toBe(false);
    expect(press("Tab").defaultPrevented).toBe(false);
    expect(on()).toBe("Kai is found");
    press("KeyE");
    expect(on()).toBe("");
    press("KeyP");
    expect(reached).toHaveBeenCalledTimes(2);
  });

  it("comes one after another when there are several, or all of them are put by at once", () => {
    const { give, on, panel } = table();
    give("One", "Two", "Three");
    expect(on()).toBe("One");
    expect(label()).toBe("Next card (2)");
    expect(hidden("card-onward")).toBe(false);
    // One won meanwhile is counted.
    give("Four");
    expect(label()).toBe("Next card (3)");
    on(armedMs);
    press("KeyE");
    expect(on()).toBe("Two");
    on(armedMs);
    byId("card-onward").click();
    expect(panel.isOpen()).toBe(false);
    expect(on()).toBe("");
    give("Five", "Six");
    on();
    on(armedMs);
    press("Escape");
    expect(on()).toBe("");
  });

  it("comes up on the last screen when it was won as the run ended, before another run begins", () => {
    const { dealing, give, maker, on } = table();
    expect(dealing.owed()).toBe(false);
    const state = led();
    maker.hear(news("found", "zora"), state, 1_000);
    // Its picture is not even taken yet: it is taken now.
    expect(dealing.owed()).toBe(true);
    const card = maker.snap(null, 1_001);
    expect(card?.facts.words.title).toBe("Zora is found");
    if (card !== null) dealing.give(card);
    expect(dealing.owed()).toBe(true);
    expect(on(16, true, false)).toBe("Zora is found");
    expect(label()).toBe("E Close");
    give("Kai is found");
    expect(byId("card-onward").textContent).toBe("Close");
    on(armedMs);
    press("KeyE");
    expect(on()).toBe("Kai is found");
    on(armedMs);
    press("KeyE");
    expect(dealing.owed()).toBe(false);
    give("Not wanted");
    dealing.clear();
    expect(on()).toBe("");
  });

  it("only goes by at the side of the screen for a player who has said so, on the card, until they say otherwise", () => {
    const { chosen, dealing, give, heard, on, panel } = table();
    give("One", "Two");
    on();
    const box = byId<HTMLInputElement>("card-each");
    expect(box.checked).toBe(true);
    box.click();
    expect(chosen.up).toBe(false);
    // The one waiting is put by with it.
    expect(label()).toBe("E Keep playing");
    on(armedMs);
    press("KeyE");
    expect(on()).toBe("");
    give("Three");
    expect(dealing.owed()).toBe(false);
    expect(on()).toBe("");
    expect(hidden("card-deal")).toBe(false);
    expect(byId("card-dealt").children).toHaveLength(2);
    expect(heard).toEqual(["card", "card"]);
    panel.open(cardsOf(["Three"]));
    expect(box.checked).toBe(false);
    box.click();
    expect(chosen.up).toBe(true);
    expect(panel.isOpen()).toBe(true);
    panel.close();
    give("Four");
    expect(on()).toBe("Four");
  });
});

describe("a card dealt at the side of the screen", () => {
  it("goes by itself, and the next takes its place", () => {
    vi.useFakeTimers();
    const deal = createDealer();
    const faces = () => ({
      back: document.createElement("canvas"),
      front: document.createElement("canvas"),
    });
    const [first, second] = [faces(), faces()];
    deal(first);
    vi.advanceTimersByTime(dealtMs - 1);
    deal(second);
    vi.advanceTimersByTime(dealtMs - 1);
    expect(hidden("card-deal")).toBe(false);
    expect([...byId("card-dealt").children]).toEqual([
      second.back,
      second.front,
    ]);
    vi.advanceTimersByTime(1);
    expect(hidden("card-deal")).toBe(true);
    expect(byId("card-dealt").children).toHaveLength(0);
    vi.useRealTimers();
  });
});

describe("the pictures of an ending the player skips", () => {
  it("are taken at once, each of its own part of the farewell, once everybody is in place in it", () => {
    const maker = createCardMaker();
    maker.hear(news("lit"), led({ cause: "lit", ended: true }), 0);
    expect(maker.snap(null, hugMs - 1)).toBeNull();
    expect([maker.owes(), maker.part()]).toEqual([true, null]);
    maker.hurry();
    const titles: string[] = [];
    const parts: (number | null)[] = [];
    for (let frame = 1; frame <= posed * 3; frame += 1) {
      const part = maker.part();
      const card = maker.snap(null, 10 + frame);
      if (card === null) continue;
      expect(frame % posed).toBe(0);
      titles.push(card.facts.words.title);
      parts.push(part);
    }
    expect(titles).toEqual([
      "The tree is lit",
      "The family sings",
      "The family flies",
    ]);
    expect(parts[0]).toBe(hugMs / 1_000);
    expect(parts[2]).toBe(flightMs / 1_000);
    expect([maker.owes(), maker.part()]).toEqual([false, null]);
    maker.hurry();
    expect(maker.snap(null, 1)).toBeNull();
  });

  it("are of one card each, however often a thing is done in a run", () => {
    const maker = createCardMaker();
    maker.hear(news("found", "kai"), led(), 0);
    maker.hear(news("found", "kai"), led(), 0);
    expect(maker.snap(null, settleMs)).not.toBeNull();
    maker.hear(news("found", "kai"), led(), 9_000);
    expect(maker.owes()).toBe(false);
    maker.clear();
    maker.hear(news("found", "kai"), led(), 9_000);
    expect(maker.owes()).toBe(true);
  });
});
