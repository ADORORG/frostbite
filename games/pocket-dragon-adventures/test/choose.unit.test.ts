// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { attachChooser } from "../src/page/chooser.ts";
import {
  agentCodes,
  attachGuard,
  lockedNote,
  takesQuest,
} from "../src/page/guard.ts";
import { attachLobby, statsOf } from "../src/page/lobby.ts";
import {
  countsOf,
  createPack,
  dunFor,
  honorOf,
  purseOf,
  takings,
} from "../src/page/pack.ts";
import { startRun } from "../src/rules/state.ts";
import { packWords, scrollClues } from "../src/script/lines.ts";
import { lairLocked, lairOpened } from "../src/script/second.ts";
import { dragonOf, dragons } from "../src/view/dragons/catalog.ts";
import { throughAt } from "../src/view/lobby/lobby.ts";
import { byId, loadPage, pointer } from "./support/dom.ts";

// Choosing a dragon and what it carries: the carousel's card (turning the ring and changing the outfit by arrows, keys and swipes), the
// choice playing out into the portal's light, the backpack with its honor and its in-game purse, and the guard that shuts out automated
// players who take one of the hidden code-only quests.
const key = (name: string): void => {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: name }));
};

beforeEach(() => {
  loadPage();
});

describe("the carousel's card", () => {
  it("turns the ring and changes the outfit by its arrows, the keys and a swipe", () => {
    const chosen = vi.fn();
    const lobby = attachLobby(chosen);
    expect(lobby.choice()).toEqual({ dragon: "tiger", outfit: "street" });
    expect(byId("lobby-name").textContent).toBe("Tiger");
    // Its words are all there before it is shown, so nothing on it moves later.
    expect(byId("lobby-hint").textContent).toMatch(/Enter chooses/u);
    expect(byId("lobby-stats").querySelectorAll("dd")).toHaveLength(4);
    lobby.show(true);
    lobby.show(true);
    expect(lobby.shown()).toBe(true);
    expect(byId("lobby").hidden).toBe(false);
    byId("lobby-next").click();
    expect(lobby.choice().dragon).toBe(dragons[1]?.id);
    byId("lobby-prev").click();
    byId("lobby-prev").click();
    expect(lobby.choice().dragon).toBe(dragons.at(-1)?.id);
    key("ArrowRight");
    key("ArrowDown");
    expect(lobby.choice()).toEqual({ dragon: "tiger", outfit: "explorer" });
    key("ArrowUp");
    key("ArrowLeft");
    key("x");
    expect(lobby.choice().outfit).toBe("street");
    const royal = byId("lobby-outfits").querySelector<HTMLButtonElement>(
      "[data-outfit=royal]",
    );
    royal?.click();
    expect(royal?.getAttribute("aria-checked")).toBe("true");
    pointer(byId("stage"), "pointerdown", { x: 300 });
    pointer(byId("stage"), "pointerup", { x: 200 });
    expect(lobby.choice().dragon).toBe("tiger");
    byId("lobby-choose").click();
    expect(chosen).toHaveBeenCalledTimes(1);
    lobby.show(false);
    key("ArrowRight");
    expect(lobby.choice().dragon).toBe("tiger");
    expect(statsOf(dragonOf("lightning"))[0]).toEqual({
      name: "speed",
      value: 10,
    });
  });

  it("keeps the second quest shut until the first is won, and lights it up when it just has been", () => {
    const lobby = attachLobby(vi.fn());
    lobby.show(true);
    const [, lair] = byId("lobby-quests").querySelectorAll("button");
    expect(lair?.getAttribute("aria-disabled")).toBe("true");
    expect(lair?.textContent).toContain(lairLocked);
    lair?.click();
    expect(lair?.classList.contains("refused")).toBe(true);
    key("q");
    expect(lobby.quest()).toBe("depths");
    // Won, while it was away.
    lobby.show(false);
    lobby.open(true);
    lobby.show(true);
    expect(lair?.textContent).toContain(lairOpened);
    expect(lair?.classList.contains("fresh")).toBe(true);
    lair?.click();
    expect(lobby.quest()).toBe("lair");
    // Remembered from another day, it is only open.
    loadPage();
    const again = attachLobby(vi.fn());
    again.open(true);
    expect(byId("lobby-quests").querySelector(".fresh")).toBeNull();
    again.open(false);
    expect(again.quest()).toBe("depths");
  });

  it("offers both quests, by a tap or a key", () => {
    const lobby = attachLobby(vi.fn());
    lobby.open(true);
    lobby.show(true);
    expect(lobby.quest()).toBe("depths");
    const cards = byId("lobby-quests").querySelectorAll("button");
    expect(cards).toHaveLength(2);
    cards[1]?.click();
    expect(lobby.quest()).toBe("lair");
    expect(cards[1]?.getAttribute("aria-checked")).toBe("true");
    expect(cards[0]?.getAttribute("aria-checked")).toBe("false");
    key("q");
    expect(lobby.quest()).toBe("depths");
    key("Q");
    expect(attachChooser(vi.fn(), vi.fn(), vi.fn()).quest()).toBe("depths");
    expect(lobby.quest()).toBe("lair");
  });

  it("plays the choice out into the light, then lets the run begin, and goes back after a run", () => {
    const choose = vi.fn();
    const back = vi.fn();
    const chooser = attachChooser(vi.fn(), choose, back);
    expect(chooser.press(0, "ready")).toBe(false);
    expect(chooser.frame(0, "ready", false).lobby).toBeNull();
    const shown = chooser.frame(0, "ready", true);
    expect(shown.lobby).toEqual({
      choice: { dragon: "tiger", outfit: "street" },
      chosen: null,
    });
    // A tap to one side turns the ring that way; one in the middle is left to choose the dragon there.
    expect(chooser.turn(0.9)).toBe(true);
    // Back from a run that Defu won: what became of it, until the next one begins.
    chooser.lost(1_250, 5_850);
    expect(byId("lobby-news").hidden).toBe(false);
    expect(byId("lobby-news").textContent).toMatch(
      /Glitchy saved three little ones.*You scored 1250, best 5850/u,
    );
    expect(chooser.frame(0, "ready", true).lobby?.choice.dragon).toBe(
      dragons[1]?.id,
    );
    expect(chooser.turn(0.1)).toBe(true);
    expect(chooser.turn(0.5)).toBe(false);
    expect(chooser.press(1_000, "ready")).toBe(true);
    expect(choose).toHaveBeenCalledWith({ dragon: "tiger", outfit: "street" });
    expect(chooser.press(1_100, "ready")).toBe(true);
    expect(chooser.frame(1_500, "ready", true).begin).toBe(false);
    expect(byId("flash").classList.contains("on")).toBe(false);
    const through = 1_000 + throughAt * 1_000;
    expect(byId("flash").classList.contains("on")).toBe(false);
    expect(chooser.frame(through, "ready", true).begin).toBe(true);
    expect(byId("flash").classList.contains("on")).toBe(true);
    expect(chooser.frame(through + 50, "ready", true).begin).toBe(false);
    chooser.started();
    expect(byId("lobby-news").hidden).toBe(true);
    chooser.frame(through + 60, "running", true);
    expect(chooser.turn(0.9)).toBe(false);
    expect(chooser.frame(through + 100, "running", true).lobby).toBeNull();
    chooser.phase("over", false);
    expect(byId<HTMLButtonElement>("dragons").disabled).toBe(false);
    byId("dragons").click();
    expect(back).toHaveBeenCalled();
    chooser.phase("running", true);
    expect(byId<HTMLButtonElement>("dragons").disabled).toBe(true);
  });

  it("begins at once, with no leap and no flash of light, where motion is to be kept down", () => {
    const chooser = attachChooser(vi.fn(), vi.fn(), vi.fn(), true);
    chooser.frame(0, "ready", true);
    expect(chooser.press(1_000, "ready")).toBe(true);
    expect(chooser.frame(1_016, "ready", true).begin).toBe(true);
    expect(chooser.frame(9_000, "ready", true).begin).toBe(false);
    expect(byId("flash").classList.contains("on")).toBe(false);
  });
});

describe("the backpack", () => {
  it("counts what the dragon carries, its honor and its purse, and pops up every bit that comes in", () => {
    const start = startRun(1);
    const later = {
      ...start,
      eggs: 0b011,
      found: 0b1,
      lit: 0b111,
      read: 0b1,
      shards: 0b11111,
      tick: 40,
    };
    const counts = countsOf(later);
    expect(counts).toMatchObject({ eggs: 2, glyphs: 1, lit: 3, shards: 5 });
    expect(purseOf(counts)).toBe(
      2 * dunFor.egg + 5 * dunFor.shard + dunFor.glyph + dunFor.potion,
    );
    expect(honorOf(counts)).toBe(200 + 25 + 30);
    const txs = takings(countsOf(start), counts);
    expect(txs).toHaveLength(15);
    expect(txs.filter((tx) => tx.kind === "honor")).toHaveLength(6);
    expect(txs[0]).toEqual({
      kind: "dun",
      text: `+${String(dunFor.shard)} $DUN`,
    });
    const pack = createPack();
    pack.show(start, 0);
    pack.show(later, 100);
    expect(byId("pack-eggs").textContent).toBe("2/3");
    expect(byId("purse").textContent).toBe(String(purseOf(counts)));
    expect(byId("honor").textContent).toBe("255");
    expect(byId("txs").children).toHaveLength(15);
    expect(byId("txs").children[1]?.getAttribute("style")).toContain("260ms");
    pack.show(later, 20_000);
    expect(byId("txs").children).toHaveLength(0);
    pack.show(start, 20_100);
    expect(byId("pack-eggs").textContent).toBe("0/3");
  });

  it("folds away to one button and opens, by a tap or I, to show its clues and secrets", () => {
    const pack = createPack();
    const start = startRun(1);
    pack.show(start, 0);
    expect(byId("pack-panel").hidden).toBe(true);
    expect(byId("pack-clues").textContent).toBe(packWords.none);
    byId("pack-toggle").click();
    expect(byId("pack-panel").hidden).toBe(false);
    expect(byId("pack-toggle").getAttribute("aria-expanded")).toBe("true");
    document.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyI" }));
    expect(byId("pack-panel").hidden).toBe(true);
    pack.toggle();
    expect(byId("pack-panel").hidden).toBe(false);
    pack.show({ ...start, broken: 0b101, scrolls: 0b100001, tick: 5 }, 10);
    expect(byId("pack-walls").textContent).toBe("2/3");
    expect(
      [...byId("pack-clues").children].map((li) => li.textContent),
    ).toEqual([scrollClues[0], scrollClues[5]]);
  });
});

describe("the guard", () => {
  it("knows the hidden quests' codes, however they are typed", () => {
    for (const code of agentCodes)
      expect(takesQuest(code.toLowerCase())).toBe(true);
    expect(takesQuest("dragon code 7")).toBe(true);
    expect(takesQuest("dragon")).toBe(false);
  });

  it("shuts the session out once, whether a code is typed in the box or anywhere, or Claim is pressed", () => {
    const locked = vi.fn();
    const guard = attachGuard(locked);
    expect(guard.locked()).toBe(false);
    const box = byId<HTMLInputElement>("agent-code");
    box.value = "hello";
    box.dispatchEvent(new Event("input"));
    expect(guard.locked()).toBe(false);
    box.value = "glyph-0451";
    box.dispatchEvent(new Event("input"));
    expect(guard.locked()).toBe(true);
    byId("agent-claim").click();
    expect(locked).toHaveBeenCalledTimes(1);
    const typed = attachGuard(vi.fn());
    for (const letter of "VAULTKEY16") key(letter);
    key("Shift");
    expect(typed.locked()).toBe(true);
    const claimed = attachGuard(vi.fn());
    byId("agent-claim").click();
    expect(claimed.locked()).toBe(true);
    expect(lockedNote).toMatch(/milestones are off/u);
    expect(byId("agent-code").closest("[aria-hidden=true]")).not.toBeNull();
    expect(byId("agent-code").tabIndex).toBe(-1);
  });
});
