// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { drawn, stashMs } from "../src/page/aside/examine.ts";
import { things } from "../src/rules/things.ts";
import { deckWords, promptCards } from "../src/script/deck.ts";
import { aloneLines, filmLines } from "../src/script/films.ts";
import { examineWords, findWords, photoFinds } from "../src/script/finds.ts";
import {
  freshPages,
  hidden,
  news,
  press,
  standing,
  title,
} from "./support/aside.ts";
import { byId, pointer } from "./support/dom.ts";
import { led } from "./support/states.ts";

freshPages();

describe("holding a thing up close", () => {
  it("only sways what is there to be read, so the deck's cards always show their faces", () => {
    const page = standing();
    page.aside.hear(news("deck", ""), led({ deck: true }));
    const seen: number[] = [];
    for (let k = 0; k < 140; k += 1) {
      const held = page.on(100);
      if (held?.kind !== "close") throw new Error("nothing held up");
      expect(held.close.find).toBe("deck");
      seen.push(held.close.round);
    }
    expect(Math.min(...seen)).toBeGreaterThan(-0.55);
    expect(Math.max(...seen)).toBeLessThan(0.4);
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(0.6);
    // Until it is taken in hand: then it stays as it is left.
    press("ArrowRight");
    const left = page.on();
    page.on(2_000);
    const later = page.on(2_000);
    if (left?.kind !== "close" || later?.kind !== "close")
      throw new Error("put away too soon");
    expect(later.close.round).toBe(left.close.round);
  });

  it("stands the run still, turns it, looks nearer, and puts a relic in the backpack by way of what it did", () => {
    const page = standing();
    expect(page.aside.still()).toBe(false);
    expect(page.aside.hear(news("relic", "1"), led())).toBe(0);
    expect(page.aside.still()).toBe(true);
    // Not while the run is paused.
    expect(page.on(16, false)).toBeNull();
    expect(hidden("examine")).toBe(true);
    const first = page.on();
    if (first?.kind !== "close") throw new Error("nothing held up");
    expect(first.close.find).toBe("mccoy");
    expect(title()).toBe(findWords("mccoy").name);
    expect(hidden("examine-more")).toBe(true);
    expect(page.heard).toContain("examine");
    // It turns by itself, until it is taken in hand.
    const later = page.on(100);
    expect(later?.kind === "close" && later.close.round).toBeGreaterThan(
      first.close.round,
    );
    const box = byId("examine");
    pointer(box, "pointerdown", { x: 100, y: 100 });
    pointer(box, "pointermove", { x: 180, y: 130 });
    pointer(box, "pointerup");
    box.dispatchEvent(new WheelEvent("wheel", { deltaY: -400 }));
    const turned = page.on();
    if (turned?.kind !== "close") throw new Error("put away too soon");
    expect(turned.close.round).toBeGreaterThan(first.close.round + 0.5);
    expect(turned.close.over).toBeGreaterThan(first.close.over);
    expect(turned.close.near).toBeGreaterThan(1.5);
    // A key it does not know does nothing, and none of them reaches the run.
    const reached = vi.fn();
    window.addEventListener("keydown", reached);
    press("KeyZ");
    press("KeyE", { repeat: true });
    page.on(1_000);
    expect(hidden("examine")).toBe(false);
    press("KeyE");
    press("KeyE");
    expect(reached).not.toHaveBeenCalled();
    window.removeEventListener("keydown", reached);
    const going = page.on(stashMs / 2);
    expect(going?.kind === "close" && going.close.stashed).toBeGreaterThan(0.3);
    page.on(stashMs);
    expect(page.heard.filter((name) => name === "stash")).toHaveLength(1);
    // What it did, once; and then the run goes on.
    const playing = page.on(100);
    expect(playing).toMatchObject({ kind: "play", played: { relic: "mccoy" } });
    expect(hidden("film")).toBe(false);
    page.through();
    expect(page.aside.still()).toBe(false);
    expect(hidden("film")).toBe(true);
    expect(byId("pack-toggle").classList.contains("bumped")).toBe(true);
  });

  it("is turned by the arrows and W, A, S and D while they are down, and brought nearer or further by + and -", () => {
    const page = standing();
    page.aside.hear(news("clue", "0"), led());
    page.on();
    const down = (code: string, key = ""): void => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { cancelable: true, code, key }),
      );
    };
    const seen = () => {
      const apart = page.on(100);
      if (apart?.kind !== "close") throw new Error("nothing held up");
      return apart.close;
    };
    down("ArrowLeft");
    const [a, b] = [seen(), seen()];
    expect(b.round).toBeLessThan(a.round);
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowLeft" }));
    const at = seen().round;
    expect(seen().round).toBe(at);
    down("KeyS");
    // Never right over.
    for (let k = 0; k < 30; k += 1) seen();
    expect(seen().over).toBeLessThan(1.5);
    // Let go in another window is let go here.
    window.dispatchEvent(new Event("blur"));
    const over = seen().over;
    expect(seen().over).toBe(over);
    down("Equal", "+");
    expect(seen().near).toBeGreaterThan(1.1);
    for (let k = 0; k < 20; k += 1) down("Minus", "-");
    expect(seen().near).toBe(0.75);
  });

  it("comes nearer between two fingers", () => {
    const page = standing();
    page.aside.hear(news("clue", "0"), led());
    page.on();
    const box = byId("examine");
    pointer(box, "pointerdown", { id: 1, x: 100, y: 100 });
    pointer(box, "pointerdown", { id: 2, x: 140, y: 100 });
    pointer(box, "pointermove", { id: 2, x: 141, y: 100 });
    pointer(box, "pointermove", { id: 2, x: 200, y: 100 });
    pointer(box, "pointermove", { id: 9, x: 900, y: 900 });
    const apart = page.on();
    expect(apart?.kind === "close" && apart.close.near).toBeGreaterThan(1.5);
    // A press on one of its buttons turns nothing.
    pointer(byId("examine-stash"), "pointerdown", { id: 3, x: 5, y: 5 });
    pointer(byId("examine-stash"), "pointermove", { id: 3, x: 500, y: 5 });
  });

  it("goes from photograph to photograph round the wall, and puts them back rather than in the backpack", () => {
    const page = standing();
    const photos = String(things.findIndex(({ id }) => id === "photos"));
    page.aside.hear(news("thing", photos), led());
    page.on();
    const seen: (string | null)[] = [];
    for (const photo of photoFinds) {
      expect(photo).toMatch(/^photo/);
      seen.push(title());
      byId("examine-next").click();
      page.on();
    }
    expect(new Set(seen).size).toBe(photoFinds.length);
    expect(title()).toBe(seen[0]);
    byId("examine-previous").click();
    expect(title()).toBe(seen.at(-1));
    expect(byId("examine-stash").textContent).toBe(examineWords.back);
    press("Escape");
    page.through();
    expect(page.aside.still()).toBe(false);
    expect(byId("pack-toggle").classList.contains("bumped")).toBe(false);
  });
});

describe("the family's deck", () => {
  it("deals a card, never the same twice running, which can be passed, changed, or answered by everybody together", () => {
    const page = standing();
    page.aside.hear(news("deck"), led({ deck: true }));
    page.on();
    expect(title()).toBe(deckWords.name);
    expect(byId("examine-more").textContent).toBe(deckWords.draw);
    byId("examine-more").click();
    page.on();
    const first = promptCards.find((card) => card.title === title());
    if (first === undefined) throw new Error("no card drawn");
    expect(byId("examine-does").textContent).toBe(first.ask);
    expect(byId("examine-look").textContent).toBe(first.first);
    expect(byId("examine-stash").textContent).toMatch(/pass/i);
    byId("examine-also").click();
    page.on();
    expect(title()).not.toBe(first.title);
    const second = promptCards.find((card) => card.title === title());
    byId("examine-more").click();
    expect(page.on()).toMatchObject({
      film: { alone: true, id: "together", suit: second?.suit },
      kind: "film",
    });
    // Nobody is found yet, and it says so.
    page.on(500);
    expect(byId("film-line").textContent).toBe(aloneLines[0]?.[1]);
    page.through();
    page.run(led({ deck: true, party: ["zora"] }));
    page.aside.hear(news("deck"), led({ deck: true }));
    page.on();
    byId("examine-more").click();
    byId("examine-more").click();
    page.on();
    page.on(500);
    expect(byId("film-line").textContent).toBe(filmLines.together[0]?.[1]);
    page.through();
    expect(page.aside.still()).toBe(false);
    for (let last = 0; last < promptCards.length; last += 1)
      for (const chance of [0, 0.4, 0.999])
        expect(drawn(last, chance)).not.toBe(`prompt${last}`);
  });
});
