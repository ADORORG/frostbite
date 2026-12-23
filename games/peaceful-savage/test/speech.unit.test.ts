// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createOverlay } from "../src/page/overlay.ts";
import { createSayings, isHere, newsLine } from "../src/page/sayings.ts";
import { createSpeech, speechMs } from "../src/page/speech.ts";
import { ticksPerSecond } from "../src/rules/constants.ts";
import { creations } from "../src/rules/create.ts";
import { places } from "../src/rules/layout.ts";
import type { News, PlayState } from "../src/rules/types.ts";
import {
  againLine,
  firstLines,
  greetings,
  greyLines,
  newsLines,
  roomLines,
} from "../src/script/speech.ts";
import { chatter, wayLines } from "../src/script/ways.ts";
import { library } from "../src/script/books.ts";
import { readingWords, seatedWords } from "../src/script/prompts.ts";
import { things } from "../src/rules/things.ts";
import type { Look } from "../src/view/reading.ts";
import { byId, loadPage } from "./support/dom.ts";
import { drawing, noDrawing } from "./support/pen.ts";
import { led } from "./support/states.ts";

const news = (kind: string, detail = "", tick = 1): News =>
  ({ detail, kind, tick }) as News;
const second = ticksPerSecond;

describe("what there is to say", () => {
  it("answers news in the words of whoever it is for", () => {
    expect(newsLine(news("found", "zora"))).toBe(greetings.zora);
    expect(newsLine(news("found", "nobody"))).toBeNull();
    expect(newsLine(news("made", "ali"))?.who).toBe("ali");
    expect(newsLine(news("made", "nobody"))).toBeNull();
    expect(newsLine(news("touch"))).toBe(newsLines.touch);
    expect(newsLine(news("touch", "again"))).toBe(againLine);
    expect(newsLine(news("greying", "1"))).toBe(greyLines[0]);
    expect(newsLine(news("greying", "2"))).toBe(greyLines[1]);
    expect(newsLine(news("thing", "3"))).toBeNull();
    expect(creations.every(({ hero }) => newsLine(news("made", hero)))).toBe(
      true,
    );
  });

  it("lets only those who are there speak", () => {
    const alone = led();
    expect(isHere(alone, "lead")).toBe(true);
    expect(isHere(alone, "kai")).toBe(true);
    expect(isHere(alone, "zora")).toBe(false);
    expect(isHere(alone, "sparky")).toBe(false);
    const together = led({ party: ["zora"], sparky: true });
    expect(isHere(together, "zora")).toBe(true);
    expect(isHere(together, "sparky")).toBe(true);
  });

  it("begins with how to walk, then says each thing the first time it matters, and never twice", () => {
    const sayings = createSayings();
    const far: Partial<PlayState> = { spark: 60, x: -9_000, z: -25_000 };
    const at = (tick: number, over: Partial<PlayState> = {}) =>
      led({ ...far, tick, ...over });
    const quiet = (state: PlayState, sat: "seat" | "swing" | null = null) =>
      sayings.next(state, false, sat, true)?.line ?? null;
    expect(quiet(at(1))).toBe(firstLines.start);
    // While it is being said, and for two seconds after, nothing else is.
    expect(sayings.next(at(30), false, null, false)).toBeNull();
    expect(quiet(at(40))).toBeNull();
    const later = 30 + second * 2;
    expect(quiet(at(later), "swing")).toBe(firstLines.swing);
    expect(quiet(at(later), "seat")).toBe(firstLines.seat);
    expect(quiet(at(later), "seat")).toBeNull();
    expect(quiet(at(later, { spark: 10 }))).toBe(firstLines.dim);
    expect(quiet(at(later, { spark: 10 }))).toBeNull();
    // Something in reach.
    expect(quiet(at(later, { x: 0, z: 4_600 }))).toBe(firstLines.act);
    // A room walked into, once the run is under way.
    expect(quiet(at(later))).toBeNull();
    expect(quiet(at(second * 12 + 1))).toBe(roomLines.meadow);
    expect(quiet(at(second * 12 + 2))).toBeNull();
    // A new run begins again from the beginning.
    expect(quiet(at(1))).toBe(firstLines.start);
  });

  it("shows the way as the arrows are laid, and another way after a good while; and talks about nothing when all is quiet", () => {
    const sayings = createSayings();
    const at = (tick: number, over: Partial<PlayState> = {}) =>
      led({ spark: 60, tick, x: -9_000, z: -25_000, ...over });
    sayings.next(at(1), false, null, true);
    const [first, second_] = wayLines.tree;
    expect(sayings.next(at(300), true, null, true)?.line).toBe(first);
    sayings.next(at(310), true, null, false);
    expect(sayings.next(at(330), true, null, false)).toBeNull();
    const still = 330 + second * 14 + 1;
    expect(sayings.next(at(still), true, null, true)?.line).toBe(second_);
    // News breaks in on anything, once.
    const told = at(still + 1, { news: news("mirror", "", still) });
    expect(sayings.next(told, false, null, false)).toMatchObject({
      breaksIn: true,
      line: newsLines.mirror,
    });
    expect(sayings.next(told, false, null, false)).toBeNull();
    // Then nothing for half a minute: the lead is alone, and Kai has something to say.
    sayings.next(at(still + 100), false, null, true);
    const idle = at(still + 100 + second * 30);
    expect(sayings.next(idle, false, null, true)?.line).toBe(
      chatter.find(({ who }) => who === "kai"),
    );
    // Someone who is not there never speaks up.
    const nobody = at(still + 200 + second * 90, { lead: "ali" });
    expect(sayings.next(nobody, false, null, true)?.line.who).toBe("ali");
  });
});

describe("the box the family talks in", () => {
  beforeEach(loadPage);
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("lets the words out a letter at a time in the speaker's own voice, their face beside them, then puts itself away", () => {
    const { calls } = drawing();
    const heard: string[] = [];
    const filmed: string[] = [];
    const speech = createSpeech(
      (effect) => heard.push(effect),
      (hero) => {
        filmed.push(hero);
        return hero === "kai" ? document.createElement("canvas") : null;
      },
    );
    const box = byId("speech");
    speech.show(null, 0, false, false);
    expect(box.hidden).toBe(true);
    const state = led({ spark: 60, tick: 5, x: -9_000, z: -25_000 });
    speech.show(state, 1_000, false, false);
    expect(box.hidden).toBe(false);
    expect(box.dataset.who).toBe("kai");
    expect(box.dataset.mood).toBe("worry");
    expect(byId("speech-name").textContent).toBe("Kai");
    expect(byId("speech-heard").textContent).toBe(
      `Kai: ${firstLines.start.words}`,
    );
    expect(byId("speech-words").textContent).toBe("");
    expect(speech.talking()).toBe("kai");
    expect(filmed).toEqual(["kai"]);
    for (let time = 1_050; time < 3_000; time += 50)
      speech.show(state, time, false, false);
    expect(firstLines.start.words).toContain(
      byId("speech-words").textContent.trim(),
    );
    expect(heard.length).toBeGreaterThan(3);
    expect(heard.every((effect) => /^kai[ABC]$/.test(effect))).toBe(true);
    // All said, it stays to be read, silent; then it goes.
    const long = speechMs(firstLines.start.words);
    speech.show(state, 1_000 + long - 10, false, false);
    expect(byId("speech-words").textContent).toBe(firstLines.start.words);
    expect(speech.talking()).toBeNull();
    speech.show(state, 1_000 + long + 10, false, false);
    expect(box.hidden).toBe(true);
    // Sparky, found: he is drawn, not filmed.
    calls.length = 0;
    const found = { ...state, news: news("sparky", "", 6), sparky: true };
    speech.show(found, 20_000, false, false);
    expect(box.dataset.who).toBe("sparky");
    expect(calls).toContain("ellipse");
    expect(filmed).toEqual(["kai"]);
    // Someone breaks in; with no picture of them, the box still speaks.
    const joined = {
      ...found,
      news: news("found", "zora", 7),
      party: ["zora" as const],
    };
    speech.show(joined, 20_100, false, false);
    expect(byId("speech-name").textContent).toBe("Zora");
    expect(filmed).toEqual(["kai", "zora"]);
    // A moment begins, or the run ends: hush.
    speech.show(joined, 20_200, false, true);
    expect(box.hidden).toBe(true);
    expect(speech.talking()).toBeNull();
    speech.show({ ...joined, ended: true }, 20_300, false, false);
    expect(box.hidden).toBe(true);
  });

  it("does without a face where nothing can be drawn", () => {
    noDrawing();
    const speech = createSpeech(
      () => undefined,
      () => null,
    );
    speech.show(led({ tick: 5, ...places.tree }), 0, false, false);
    expect(byId("speech").hidden).toBe(false);
  });
});

describe("the lines over the screen while something is looked at", () => {
  beforeEach(loadPage);

  it("say what turns the page and what puts the book back, and give its words to be read out", () => {
    const overlay = createOverlay(() => "E");
    const state = led({ x: 9_100, z: 5_950 });
    const look = (book: number, opening: number): Look => ({
      at: { book, kind: "book", opening, turned: 1 },
      near: 1,
      since: 1,
    });
    const last = (library[0]?.pages.length ?? 1) - 1;
    overlay.show(state, 0, false, look(0, 0));
    expect(byId("prompt").textContent).toBe(`E: ${readingWords.more}`);
    const page = byId("reading").textContent;
    expect(page).toContain(library[0]?.title);
    expect(page).toContain(library[0]?.pages[0]?.words);
    overlay.show(state, 0, false, look(0, last));
    expect(byId("prompt").textContent).toBe(`E: ${readingWords.last}`);
    // A book that is not there reads as nothing, and breaks nothing.
    overlay.show(state, 0, false, look(99, 0));
    expect(byId("reading").textContent).toBe(". ");
    // A clue is on its scroll, so its line over the screen is for the ear.
    const clue: Look = { at: { index: 0, kind: "clue" }, near: 1, since: 1 };
    overlay.show(state, 0, false, clue);
    expect(byId("reading").textContent).toBe("");
    expect(byId("toast").dataset.read).toBe("true");
    overlay.show(state, 0);
    expect(byId("toast").dataset.read).toBe("false");
    // Sat on a chair of the porch.
    const chair = things.findIndex(({ id }) => id === "porchchair");
    const { x = 0, z = 0 } = things[chair] ?? {};
    const near = led({ tick: 9, x, z: z - 700 });
    overlay.show(near, 0);
    overlay.show(
      { ...near, news: news("thing", String(chair), 10), tick: 10 },
      0,
    );
    expect(byId("prompt").textContent).toBe(`E: ${seatedWords.seat}`);
  });
});
