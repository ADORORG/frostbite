// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EffectName } from "../src/audio.ts";
import { effects } from "../src/audio.ts";
import { createAside } from "../src/page/aside/aside.ts";
import { cuesOf } from "../src/page/aside/cues.ts";
import { drawn, stashMs } from "../src/page/aside/examine.ts";
import { filmSounds, playSounds } from "../src/page/aside/film-sounds.ts";
import { packed } from "../src/page/aside/finds.ts";
import { settledMs } from "../src/page/aside/screening.ts";
import type { Card } from "../src/page/cards.ts";
import { relics } from "../src/rules/collect.ts";
import { beginMoment } from "../src/rules/moment.ts";
import { things } from "../src/rules/things.ts";
import type { News, PlayState } from "../src/rules/types.ts";
import { deckWords, promptCards } from "../src/script/deck.ts";
import { filmLines, playLines, relicSeconds } from "../src/script/films.ts";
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
import type { Apart } from "../src/view/apart.ts";
import { type FilmId, films } from "../src/view/films/films.ts";
import { byId, loadPage, pointer } from "./support/dom.ts";
import { drawing } from "./support/pen.ts";
import { led } from "./support/states.ts";

const news = (kind: News["kind"], detail = ""): News => ({
  detail,
  kind,
  tick: 1,
});
const press = (code: string, over: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    code,
    ...over,
  });
  (document.activeElement ?? document.body).dispatchEvent(event);
  window.dispatchEvent(new KeyboardEvent("keyup", { code }));
  return event;
};

// The page's own, on a clock of the test's.
function standing(deep = true) {
  let time = 1_000;
  const heard: EffectName[] = [];
  const opened: number[] = [];
  const pictured: Find[] = [];
  const aside = createAside({
    card: (index) => opened.push(index),
    deep: () => deep,
    sfx: (effect) => heard.push(effect),
  });
  let cards: readonly Card[] = [];
  let state = led();
  const on = (ms = 16, free = true): Apart | null => {
    time += ms;
    return aside.frame({
      cards,
      free,
      picture: (find) => {
        pictured.push(find);
        return document.createElement("canvas");
      },
      running: true,
      state,
      time,
    });
  };
  // On until whatever is shown is over.
  const through = (): void => {
    for (let k = 0; k < 400 && on(100) !== null; k += 1);
  };
  return {
    aside,
    deal: (given: readonly Card[]) => {
      cards = given;
    },
    heard,
    now: () => time,
    on,
    opened,
    pictured,
    run: (next: PlayState) => {
      state = next;
    },
    through,
  };
}

const title = (): string | null => byId("examine-name").textContent;
const hidden = (id: string): boolean => byId(id).hidden;

beforeEach(() => {
  loadPage();
  drawing();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("what the news of a run brings to look at", () => {
  const shown = (one: News, state: PlayState, first = false): string[] =>
    cuesOf(one, state, first).map((cue) =>
      cue.kind === "film" ? `film ${cue.film.id}` : `close ${cue.find}`,
    );

  it("is a film at each turning point of the story", () => {
    const state = led({ party: ["zora", "ali"] });
    expect(shown(news("sparky"), state)).toEqual(["film sparky"]);
    expect(shown(news("found", "ali"), state)).toEqual([]);
    expect(
      shown(news("found", "heerah"), led({ party: ["zora", "ali", "heerah"] })),
    ).toEqual(["film family"]);
    expect(shown(news("jackets"), state)).toEqual(["film jackets"]);
    expect(shown(news("rise"), state)).toEqual(["film snake"]);
    expect(shown(news("lit"), state)).toEqual(["film ancestors"]);
    expect(shown(news("made", "kai"), state)).toEqual(["film hologram"]);
    for (const by of ["ali", "heerah", "zora"])
      expect(shown(news("made", by), state)).toEqual(["film kept"]);
    // Each level of a thing being made, as it goes up; and no other moment.
    const making = beginMoment(state, "hologram");
    for (const kind of ["beat-good", "beat-perfect", "breath-out"] as const)
      expect(shown(news(kind), making)).toEqual(["film grow"]);
    expect(shown(news("beat-missed"), making)).toEqual([]);
    expect(shown(news("beat-good"), beginMoment(state, "forge"))).toEqual([]);
    expect(shown(news("beat-good"), state)).toEqual([]);
  });

  it("is a thing held up close when one is found, the first thread and no other, and the photographs when they are touched", () => {
    const state = led();
    relicFinds.forEach((relic, index) => {
      expect(shown(news("relic", String(index)), state)).toEqual([
        `close ${relic}`,
      ]);
    });
    expect(relics).toHaveLength(relicFinds.length);
    expect(shown(news("clue", "3"), state)).toEqual(["close clue3"]);
    expect(shown(news("clue", "99"), state)).toEqual([]);
    expect(shown(news("thread", "0"), state, true)).toEqual(["close thread"]);
    expect(shown(news("thread", "1"), state)).toEqual([]);
    expect(shown(news("deck"), state)).toEqual(["close deck"]);
    const photos = things.findIndex(({ id }) => id === "photos");
    expect(shown(news("thing", String(photos)), state)).toEqual([
      "close photo0",
    ]);
    expect(shown(news("thing", "0"), state)).toEqual([]);
  });
});

describe("holding a thing up close", () => {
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
    for (const _ of photoFinds) {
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
      film: { id: "together", suit: second?.suit },
      kind: "film",
    });
    page.through();
    expect(page.aside.still()).toBe(false);
    for (let last = 0; last < promptCards.length; last += 1)
      for (const chance of [0, 0.4, 0.999])
        expect(drawn(last, chance)).not.toBe(`prompt${last}`);
  });
});

describe("a film", () => {
  it("plays with its words and its sounds in time, ends with any key but not at once, and is waited for", async () => {
    const page = standing();
    const best = page.aside.hear(news("sparky"), led());
    expect(best).toBeGreaterThan(1_000);
    expect(page.on()).toMatchObject({ film: { id: "sparky", since: 0 } });
    expect(byId("film").dataset.brief).toBe("false");
    let settled = false;
    const waiting = page.aside.settled().then(() => (settled = true));
    page.on(300);
    expect(byId("film-line").textContent).toBe(filmLines.sparky[0]?.[1]);
    expect(page.heard[0]).toBe("storm");
    // The press that began it does not end it.
    press("KeyE");
    expect(page.on()).not.toBeNull();
    page.on(settledMs);
    press("Tab");
    press("KeyE", { repeat: true });
    expect(page.on()).not.toBeNull();
    await Promise.resolve();
    expect(settled).toBe(false);
    press("Space");
    expect(page.on()).toBeNull();
    expect(byId("film-line").textContent).toBe("");
    page.on();
    await waiting;
    expect(settled).toBe(true);
  });

  it("ends by itself, or by a tap; a level going up has no bars and no words; and a cleared run forgets what was to come", () => {
    const page = standing();
    const making = beginMoment(led(), "hologram");
    page.aside.hear(news("beat-good"), making);
    page.on();
    expect(byId("film").dataset.brief).toBe("true");
    expect(byId("film-skip").textContent).toBe("");
    page.through();
    expect(page.aside.still()).toBe(false);
    page.aside.hear(news("made", "kai"), led());
    page.on();
    page.on(settledMs + 50);
    pointer(byId("film"), "pointerdown");
    expect(page.on()).toBeNull();
    expect(byId("pack-toggle").classList.contains("bumped")).toBe(true);
    page.aside.hear(news("jackets"), led());
    page.aside.clear();
    expect(page.on()).toBeNull();
    expect(page.aside.still()).toBe(false);
  });

  it("has words in order, sounds the game has, and is long enough for both", () => {
    const ids = Object.keys(films) as FilmId[];
    for (const id of ids) {
      const last = films[id].lasts;
      const told = filmLines[id].map(([at]) => at);
      expect(told).toEqual([...told].sort((a, b) => a - b));
      for (const at of told) expect(at).toBeLessThan(last - 1);
      const played = filmSounds[id].map(([at]) => at);
      expect(played).toEqual([...played].sort((a, b) => a - b));
      expect(played.at(-1)).toBeLessThan(last);
      for (const [, name] of filmSounds[id])
        expect(effects).toHaveProperty(name);
    }
    for (const relic of relicFinds) {
      expect(playLines[relic].length).toBeGreaterThan(1);
      expect(playLines[relic].at(-1)?.[0]).toBeLessThan(relicSeconds - 1);
      expect(playSounds[relic].at(-1)?.[0]).toBeLessThan(relicSeconds);
      for (const [, name] of playSounds[relic])
        expect(effects).toHaveProperty(name);
    }
  });

  it("is never shown over the flat map, and holds nothing up", () => {
    const page = standing(false);
    for (const kind of ["sparky", "deck", "jackets"] as const)
      expect(page.aside.hear(news(kind), led())).toBeNull();
    expect(page.on()).toBeNull();
    expect(page.aside.still()).toBe(false);
  });
});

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
