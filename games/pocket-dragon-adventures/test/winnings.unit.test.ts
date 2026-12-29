// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { rememberedIn } from "../src/page/keeping.ts";
import { rankOf } from "../src/page/grade.ts";
import { scoreOf } from "../src/rules/score.ts";
import type { PlayState } from "../src/rules/types.ts";
import { boardNames, boardWords, rankWords } from "../src/script/board.ts";
import { byId } from "./support/dom.ts";
import { inLair, won } from "./support/second-states.ts";
import {
  openPage,
  press,
  settle,
  setUp,
  shutPage,
  start,
} from "./support/winnings.ts";

// What a player wins, as the page gives it: a card with each medal, the cards at the end of the second quest, the final score's own, and a
// place on the leaderboard; and all of it kept.
beforeEach(openPage);
afterEach(shutPage);
const end: PlayState = { ...won(), tick: 9_000, world: 9_000 };

describe("what the player wins", () => {
  it("is a medal and a card for a milestone, and a card alone for a trophy, once nothing is in the way", () => {
    const { badges, ids, winnings } = setUp();
    winnings.medals.earn("first-shard");
    winnings.medals.show(start, true);
    expect(ids()).toEqual([]);
    winnings.medals.show({ ...start, tick: 101 }, false);
    expect(badges.earn).toHaveBeenCalledWith("first-shard", "First shard");
    winnings.medals.show({ ...start, felt: [1, 0, 0], tick: 102 }, false);
    expect(ids()).toEqual(["first-shard", "wings-1"]);
    expect(badges.earn).toHaveBeenCalledOnce();
  });

  it("is, at the end of the second quest, three cards, the great one in the credits, and the final score's", async () => {
    const { ids, winnings } = setUp(end);
    const hung = document.querySelector<HTMLImageElement>("#finale-card");
    expect(hung?.hidden).toBe(true);
    expect(winnings.finished(end)).toBe(true);
    await settle();
    expect(ids()).toEqual([
      "eggs-saved",
      "beat-defu",
      "ancient-dragon",
      "quest-two",
      "final-score",
    ]);
    expect(hung?.hidden).toBe(false);
    expect(hung?.alt).toBe("Legend of the Lair");
    // The same again is no better.
    expect(winnings.finished(end)).toBe(false);
    expect(ids()).toHaveLength(5);
  });

  it("is no final score until a quest is won, but a place on the board all the same", () => {
    const { ids, keeping, winnings } = setUp();
    winnings.finished({ ...start, eggs: 0b1, ended: true });
    expect(ids()).toEqual([]);
    expect(keeping.runs()).toHaveLength(1);
    winnings.finished({ ...start, bornTick: 60, eggs: 0b111, ended: true });
    expect(ids()).toEqual(["final-score"]);
  });

  it("times the Lair from the door, with the time spent reading left out", () => {
    const { keeping, winnings } = setUp(end);
    const at = (tick: number, pondered: number): PlayState => ({
      ...inLair(1, { guards: [] }),
      pondered,
      tick,
      world: tick,
    });
    winnings.medals.show(at(1_000, 0), false);
    winnings.medals.show(at(1_030, 0), false);
    winnings.finished({ ...end, pondered: 300, tick: 4_300 });
    expect(keeping.runs()[0]?.lair).toBe(100);
    // Another run begins from nothing.
    winnings.medals.show(start, false);
    winnings.finished({ ...end, tick: 4_300 });
    expect(keeping.runs()[1]?.lair).toBe(0);
  });

  it("stops the run while a card is being shared, and lets it go on after", () => {
    const { pause, winnings } = setUp(end);
    winnings.cards.win("first-shard", end);
    document.querySelector<HTMLElement>("[data-cards]")?.click();
    expect(byId("album").hidden).toBe(false);
    expect(pause.paused()).toBe(true);
    byId("album-close").click();
    expect(pause.paused()).toBe(false);
  });
});

describe("the leaderboard", () => {
  const opener = (): HTMLElement => {
    const button = document.querySelector<HTMLElement>("[data-board]");
    if (button === null) throw new Error("no way in");
    return button;
  };

  it("opens on the final scores, with the rank and the marks of the run just played", () => {
    const { keeping, winnings } = setUp(end);
    opener().click();
    expect(byId("board-list").textContent).toBe(boardWords.empty);
    expect(byId("board-marks").hidden).toBe(true);
    winnings.finished(end);
    opener().click();
    expect(byId("board").hidden).toBe(false);
    expect(byId("board-what").textContent).toBe(boardNames.overall[1]);
    const [run] = keeping.runs();
    const rank = rankOf(run?.overall ?? 0);
    const line = byId("board-list").querySelector("li");
    expect(line?.dataset.latest).toBe("true");
    expect(line?.textContent).toContain(rankWords[rank]);
    expect(line?.textContent).toContain(boardWords.yours);
    expect(byId("board-marks").querySelectorAll("meter")).toHaveLength(5);
  });

  it("goes from board to board with the tabs and the arrows, and shuts", () => {
    const { winnings } = setUp(end);
    winnings.finished(end);
    opener().click();
    const tabs = [...byId("board-tabs").querySelectorAll("button")];
    expect(tabs.length).toBe(Object.keys(boardNames).length);
    tabs[1]?.click();
    expect(byId("board-list").textContent).toContain(
      scoreOf(end).toLocaleString("en-US"),
    );
    expect(byId("board-marks").hidden).toBe(true);
    press("ArrowRight");
    expect(tabs[2]?.getAttribute("aria-selected")).toBe("true");
    // The eggs of the first quest were not hatched in this one.
    expect(byId("board-list").textContent).toBe(boardWords.empty);
    press("ArrowLeft");
    press("ArrowLeft");
    press("ArrowLeft");
    expect(tabs.at(-1)?.getAttribute("aria-selected")).toBe("true");
    press("KeyW");
    press("Escape");
    expect(byId("board").hidden).toBe(true);
    press("ArrowLeft");
    opener().click();
    byId("board-list").click();
    expect(byId("board").hidden).toBe(false);
    byId("board").click();
    expect(byId("board").hidden).toBe(true);
    opener().click();
    byId("board-close").click();
    expect(byId("board").hidden).toBe(true);
  });
});

describe("what is kept", () => {
  it("is the best, the second quest once it is open, the cards, the runs and how loud it is", () => {
    const { keeping, save, winnings } = setUp(end);
    expect(keeping.lair()).toBe(false);
    keeping.open();
    keeping.open();
    expect(save).toHaveBeenCalledOnce();
    winnings.finished(end);
    expect(keeping.best()).toBe(scoreOf(end));
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({ best: scoreOf(end), lair: true }),
    );
    byId("sound").querySelector("button")?.click();
    const remembered = {
      cards: winnings.cards.list(),
      cardsUp: false,
      lair: false,
      progress: {
        best: 5,
        sound: { effects: true, music: false, volume: 0.4 },
      } as never,
      register: { copies: 0, owner: 0 },
      runs: keeping.runs(),
    };
    keeping.register({ copies: 2, owner: 71 });
    // What is remembered of the player now here takes the place of everything held: nothing of the last one's stays.
    keeping.adopt(remembered);
    expect(keeping.lair()).toBe(false);
    expect(keeping.cardsUp()).toBe(false);
    // (They are held up unless the player has said not to.)
    expect(rememberedIn({ cardsUp: false }).cardsUp).toBe(false);
    expect(rememberedIn({ cardsUp: "no" }).cardsUp).toBe(true);
    expect(rememberedIn(null).cardsUp).toBe(true);
    keeping.showCards(true);
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({ cardsUp: true }),
    );
    expect(keeping.best()).toBe(5);
    expect(keeping.registered()).toEqual({ copies: 0, owner: 0 });
    // A player with no cards or runs has none in the next thing saved either.
    expect(winnings.cards.list()).not.toEqual([]);
    keeping.adopt({ ...remembered, cards: [], runs: [] });
    keeping.register({ copies: 0, owner: 0 });
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({ cards: [], runs: "" }),
    );
    keeping.adopt(remembered);
    // The badges may say the first quest is won where the record does not.
    keeping.proven(true);
    expect(keeping.lair()).toBe(true);
    keeping.proven(false);
    expect(keeping.lair()).toBe(false);
    keeping.proven(true);
    keeping.adopt({ ...remembered, register: { copies: 9, owner: 8 } });
    expect(keeping.registered()).toEqual({ copies: 9, owner: 8 });
    keeping.cards(winnings.cards.list());
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        cards: expect.arrayContaining([
          expect.objectContaining({
            id: "final-score",
            won: expect.objectContaining({ device: "computer" }) as unknown,
          }),
        ]) as unknown,
        lair: true,
        register: { copies: 9, owner: 8 },
      }),
    );
  });
});
