// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { packed } from "../src/page/aside/finds.ts";
import { packStays } from "../src/page/aside/pack.ts";
import type { Card } from "../src/page/cards.ts";
import type { PlayState } from "../src/rules/types.ts";
import { promptCards } from "../src/script/deck.ts";
import { relicSeconds } from "../src/script/films.ts";
import {
  clueFinds,
  examineWords,
  type Find,
  findWords,
  madeFinds,
  photoFinds,
  relicFinds,
} from "../src/script/finds.ts";
import { packWords } from "../src/script/pack.ts";
import { freshPages, hidden, press, standing, title } from "./support/aside.ts";
import { byId } from "./support/dom.ts";
import { led } from "./support/states.ts";

freshPages();

describe("the backpack", () => {
  const full = (): PlayState =>
    led({
      cluesTaken: clueFinds.map((_, index) => index === 2),
      deck: true,
      made: ["kai", "zora"],
      relicsTaken: relicFinds.map((_, index) => index < 2),
      threads: 3,
    });

  it("holds what the run says was found, each in its place", () => {
    expect(packed(led())).toEqual([]);
    expect(packed(full())).toEqual([
      "deck",
      "thread",
      "hologram",
      "masterpiece",
      "banneker",
      "mccoy",
      "clue2",
    ]);
    const woven = { ...full(), jackets: true, threads: 6 };
    expect(packed(woven)).toContain("jacket");
    expect(packed(woven)).not.toContain("thread");
  });

  it("opens over the run, draws its things one a frame, and holds one up again, a relic with what it did", () => {
    const page = standing();
    page.run(full());
    page.on();
    expect(byId("pack-count").textContent).toBe("7");
    expect(hidden("pack-toggle")).toBe(false);
    press("KeyI");
    expect(hidden("pack-panel")).toBe(false);
    expect(page.aside.still()).toBe(true);
    for (let k = 0; k < 10; k += 1) page.on();
    expect(page.pictured).toEqual(packed(full()));
    const things = [
      ...byId("pack-relics").querySelectorAll<HTMLButtonElement>("button"),
    ];
    expect(things).toHaveLength(relicFinds.length);
    expect(things.filter(({ disabled }) => !disabled)).toHaveLength(2);
    expect(things[4]?.textContent).toBe(packWords.empty);
    expect(byId("pack-cards").textContent).toBe(packWords.none);
    things[1]?.click();
    page.on();
    expect(hidden("pack-panel")).toBe(true);
    expect(title()).toBe(findWords("mccoy").name);
    // From here it goes round the same shelf.
    byId("examine-next").click();
    expect(title()).toBe(findWords("banneker").name);
    expect(byId("examine-more").textContent).toBe(examineWords.watch);
    byId("examine-more").click();
    expect(page.on()).toMatchObject({ played: { relic: "banneker" } });
    // It is held up again after its scene, and put away without another.
    page.on(relicSeconds * 1_000);
    page.on();
    expect(title()).toBe(findWords("banneker").name);
    press("Enter");
    page.through();
    // Taken out of the backpack, it goes back into it, and the backpack is still open.
    expect(hidden("pack-panel")).toBe(false);
    press("Escape");
    expect(page.aside.still()).toBe(false);
  });

  it("goes from thing to thing by the arrows, and shuts by I, Escape or its button", () => {
    const page = standing();
    page.run(full());
    page.on();
    byId("pack-toggle").click();
    page.on();
    const at = (): string | null | undefined =>
      document.activeElement?.textContent;
    press("ArrowRight");
    const first = at();
    expect(first).toContain(findWords("deck").name);
    press("ArrowDown");
    expect(at()).toContain(findWords("thread").name);
    press("ArrowLeft");
    expect(at()).toBe(first);
    press("KeyQ");
    press("Escape");
    expect(hidden("pack-panel")).toBe(true);
    press("KeyI");
    press("KeyI");
    expect(hidden("pack-panel")).toBe(true);
    page.aside.pack.toggle();
    byId("pack-close").click();
    expect(hidden("pack-panel")).toBe(true);
    expect(page.on()).toBeNull();
  });

  it("shuts itself when nobody has touched it for nine seconds, and not a moment before", () => {
    const page = standing();
    const wait = (ms: number): boolean => {
      page.on(ms);
      return !hidden("pack-panel");
    };
    page.run(full());
    page.on();
    press("KeyI");
    page.on();
    expect(packStays).toBe(9_000);
    expect(wait(8_900)).toBe(true);
    expect(byId("pack-left").style.transform).toBe("scaleX(0.011)");
    // A hand moving over it, a scroll or a key is somebody there: it begins again.
    for (const kind of ["pointermove", "wheel"]) {
      byId("pack-relics").dispatchEvent(new Event(kind, { bubbles: true }));
      page.on();
      expect(wait(8_900)).toBe(true);
    }
    press("ArrowRight");
    page.on();
    expect(wait(8_900)).toBe(true);
    // So is a card opened over it, for as long as it is looked at.
    page.cover(true);
    expect(wait(60_000)).toBe(true);
    page.cover(false);
    expect(wait(8_900)).toBe(true);
    expect(wait(200)).toBe(false);
    expect(page.aside.still()).toBe(false);
    // Opened again, it has its nine seconds again.
    press("KeyI");
    page.on();
    expect(wait(8_900)).toBe(true);
  });

  it("keeps the cards won, and opens one to save and share", () => {
    const page = standing();
    const face = document.createElement("canvas");
    const card = (name: string): Card =>
      ({
        faces: { back: face, front: face },
        facts: { words: { title: name } },
        photo: face,
      }) as unknown as Card;
    page.deal([card("One"), card("Two")]);
    page.on();
    expect(byId("pack-count").textContent).toBe("2");
    page.aside.pack.toggle();
    page.on();
    const cards = byId("pack-cards").querySelectorAll("button");
    expect([...cards].map(({ textContent }) => textContent)).toEqual([
      "One",
      "Two",
    ]);
    cards[1]?.click();
    expect(page.opened).toEqual([1]);
    // It lies over the backpack, and has the keys while it does.
    page.cover(true);
    press("KeyI");
    press("Escape");
    expect(hidden("pack-panel")).toBe(false);
    page.cover(false);
    press("Escape");
    expect(hidden("pack-panel")).toBe(true);
  });

  it("has a name, a kind, words and something to look for, for everything there is to find", () => {
    const all: readonly Find[] = [
      "deck",
      "jacket",
      "thread",
      ...clueFinds,
      ...madeFinds,
      ...photoFinds,
      ...relicFinds,
      ...promptCards.map((_, k) => `prompt${k}` as const),
    ];
    for (const find of all)
      for (const words of Object.values(findWords(find)))
        expect(words, find).toMatch(/\w/);
  });
});
