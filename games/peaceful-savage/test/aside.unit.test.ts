// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { effects } from "../src/audio.ts";
import { cuesOf } from "../src/page/aside/cues.ts";
import { filmSounds, playSounds } from "../src/page/aside/film-sounds.ts";
import { settledMs } from "../src/page/aside/screening.ts";
import { relics } from "../src/rules/collect.ts";
import { beginMoment } from "../src/rules/moment.ts";
import { things } from "../src/rules/things.ts";
import type { News, PlayState } from "../src/rules/types.ts";
import { filmLines, playLines, relicSeconds } from "../src/script/films.ts";
import { relicFinds } from "../src/script/finds.ts";
import { type FilmId, films } from "../src/view/films/films.ts";
import { freshPages, news, press, standing } from "./support/aside.ts";
import { byId, pointer } from "./support/dom.ts";
import { led } from "./support/states.ts";

freshPages();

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
    expect(shown(news("beat-miss"), making)).toEqual([]);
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
