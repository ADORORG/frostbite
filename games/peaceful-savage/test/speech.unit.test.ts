// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createFaces } from "../src/page/faces.ts";
import { piecesOf, plainOf, writeWithCaps } from "../src/page/keycaps.ts";
import { createOverlay } from "../src/page/overlay.ts";
import { createQuest, questOf } from "../src/page/quest.ts";
import { createSpeech, speechMs } from "../src/page/speech.ts";
import { createStepVoice } from "../src/page/step-voice.ts";
import { places } from "../src/rules/layout.ts";
import { beginMoment } from "../src/rules/moment.ts";
import { things } from "../src/rules/things.ts";
import type { News, PlayState } from "../src/rules/types.ts";
import { library } from "../src/script/books.ts";
import { questPresses } from "../src/script/press.ts";
import { readingWords, seatedWords } from "../src/script/prompts.ts";
import { firstLines } from "../src/script/speech.ts";
import { beatSteps } from "../src/script/steps.ts";
import { sideTips } from "../src/script/tips.ts";
import type { Look } from "../src/view/reading.ts";
import { byId, loadPage } from "./support/dom.ts";
import { drawing, noDrawing } from "./support/pen.ts";
import { at, led } from "./support/states.ts";

const news = (kind: string, detail = "", tick = 1): News =>
  ({ detail, kind, tick }) as News;
const nowhere = { x: -9_000, z: -25_000 };

beforeEach(loadPage);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the keys in the words", () => {
  it("are told apart from the words round them, and heard without their brackets", () => {
    const line = "Press [E], or the [arrow keys].";
    expect(piecesOf(line)).toEqual([
      { cap: false, text: "Press " },
      { cap: true, text: "E" },
      { cap: false, text: ", or the " },
      { cap: true, text: "arrow keys" },
      { cap: false, text: "." },
    ]);
    expect(plainOf(line)).toBe("Press E, or the arrow keys.");
    expect(piecesOf("Nothing to press")).toHaveLength(1);
  });

  it("are drawn as buttons, each whole as soon as its first letter is out", () => {
    const into = document.createElement("p");
    writeWithCaps(into, "Hold [Shift] now", 3);
    expect(into.innerHTML).toBe("Hol");
    writeWithCaps(into, "Hold [Shift] now", 6);
    expect(into.querySelector("kbd.wide")?.textContent).toBe("Shift");
    expect(into.textContent).toBe("Hold Shift");
    writeWithCaps(into, "[E] Sit down");
    expect(into.querySelector("kbd")?.className).toBe("keycap");
    expect(into.textContent).toBe("E Sit down");
  });
});

describe("the box the family talks in", () => {
  it("lets the words out a letter at a time in the speaker's own voice, their face beside them, then puts itself away", () => {
    const { calls } = drawing();
    const heard: string[] = [];
    const filmed: string[] = [];
    const speech = createSpeech(
      (effect) => heard.push(effect),
      createFaces((hero) => {
        filmed.push(hero);
        return hero === "kai" ? document.createElement("canvas") : null;
      }),
    );
    const box = byId("speech");
    speech.show(null, 0, false, false);
    expect(box.hidden).toBe(true);
    const state = led({ spark: 60, tick: 5, ...nowhere });
    speech.show(state, 1_000, false, false);
    expect(box.hidden).toBe(false);
    expect(box.dataset.who).toBe("kai");
    expect(box.dataset.mood).toBe("worry");
    expect(byId("speech-name").textContent).toBe("Kai");
    const plain = plainOf(firstLines.start.words);
    expect(byId("speech-heard").textContent).toBe(`Kai: ${plain}`);
    expect(byId("speech-words").textContent).toBe("");
    expect(speech.talking()).toBe("kai");
    expect(filmed).toEqual(["kai"]);
    for (let time = 1_050; time < 3_000; time += 50)
      speech.show(state, time, false, false);
    expect(plain).toContain(byId("speech-words").textContent.trim());
    expect(heard.length).toBeGreaterThan(3);
    expect(heard.every((effect) => /^kai[ABC]$/.test(effect))).toBe(true);
    // All said, it stays to be read, silent, its key a button; then it goes.
    const long = speechMs(plain, "worry");
    speech.show(state, 1_000 + long - 10, false, false);
    expect(byId("speech-words").textContent).toBe(plain);
    expect(byId("speech-words").querySelector("kbd")?.textContent).toBe(
      "arrow keys",
    );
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
    const joined: PlayState = {
      ...found,
      news: news("found", "zora", 7),
      party: ["zora"],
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

  it("puts a line about a thing away as soon as the thing is left behind", () => {
    noDrawing();
    const speech = createSpeech(
      () => undefined,
      createFaces(() => null),
    );
    const near = (tick: number) => ({ ...at(led(), places.tree), tick });
    speech.show(near(1), 0, false, false);
    speech.show(near(10), 9_000, false, false);
    speech.show(near(20), 9_100, false, false);
    expect(byId("speech-heard").textContent).toContain(
      plainOf(questPresses.tree.first.words),
    );
    speech.show(led({ ...nowhere, tick: 21 }), 9_200, false, false);
    expect(byId("speech").hidden).toBe(false);
    speech.show(led({ ...nowhere, tick: 22 }), 10_400, false, false);
    expect(byId("speech").hidden).toBe(true);
  });

  it("speaks of what is the lead's own as their own", () => {
    noDrawing();
    const said = (lead: "heerah" | "kai") => {
      const speech = createSpeech(
        () => undefined,
        createFaces(() => null),
      );
      // The bench on the porch, with Kai found and his tower in pieces: a while with nothing said, and somebody thinks of it.
      let words = "";
      for (let tick = 1; tick < 3_600; tick += 3) {
        const state = led({
          deck: true,
          lead,
          pancakes: true,
          party: lead === "kai" ? ["heerah"] : ["kai"],
          spark: 60,
          sparky: true,
          tick,
          touchedTree: true,
          ...nowhere,
          x: nowhere.x + (tick % 2) * 900,
        });
        speech.show(state, tick * 33, false, false);
        words += ` ${byId("speech-heard").textContent}`;
      }
      return words;
    };
    expect(said("heerah")).toContain(plainOf(sideTips.tower.words));
    expect(said("kai")).toContain(plainOf(sideTips.tower.own?.words ?? "?"));
  });
});

describe("whoever leads, in a challenge's panel", () => {
  it("says what to press, whole, the moment a step begins, and once", () => {
    drawing();
    const heard: string[] = [];
    const voice = createStepVoice(
      (effect) => heard.push(effect),
      createFaces(() => document.createElement("canvas")),
    );
    voice.show(led());
    expect(byId("moment-hint").textContent).toBe("");
    const forging = beginMoment(led({ lead: "zora", tick: 9 }), "forge");
    voice.show(forging);
    voice.show({ ...forging, tick: 12 });
    expect(byId("moment").dataset.who).toBe("zora");
    expect(byId("moment-name").textContent).toBe("Zora");
    expect(byId("moment-hint").textContent).toBe(
      plainOf(beatSteps.first.words),
    );
    expect(byId("moment-hint").querySelector("kbd")?.textContent).toBe("E");
    expect(byId("moment-heard").textContent).toContain("Zora: Press E when");
    expect(heard).toEqual(["zoraA"]);
    const missed = { ...forging, news: news("beat-miss", "", 40) };
    voice.show(missed);
    expect(byId("moment-hint").textContent).toBe(
      plainOf(beatSteps.missed.words),
    );
    expect(heard).toHaveLength(2);
    voice.show({ ...missed, ended: true });
    expect(heard).toHaveLength(2);
  });
});

describe("the quest in the corner", () => {
  it("shows the step just done, the one to do now with how far along it is, and the next", () => {
    expect(questOf(led()).map(({ mark }) => mark)).toEqual(["now", "next"]);
    const finding = led({ party: ["ali"], sparky: true, touchedTree: true });
    expect(questOf(finding)).toEqual([
      { mark: "done", text: "Help the last lit lamp" },
      { mark: "now", text: "Find the family 1/3" },
      { mark: "next", text: "Listen to the sly snakes 0/6" },
    ]);
    const done = led({
      cause: "lit",
      jackets: true,
      party: ["ali", "zora", "heerah"],
      sparky: true,
      threads: 6,
      touchedTree: true,
    });
    expect(questOf(done).map(({ mark }) => mark)).toEqual(["done"]);
    const show = createQuest();
    const box = byId("quest");
    show(finding);
    expect(box.dataset.on).toBe("true");
    const first = byId("quest-steps").firstChild;
    show({ ...finding, tick: 9 });
    // Written again only when it changes.
    expect(byId("quest-steps").firstChild).toBe(first);
    show(beginMoment(finding, "forge"));
    expect(box.dataset.on).toBe("false");
    show(null);
    expect(box.dataset.on).toBe("false");
  });
});

describe("the lines over the screen while something is looked at", () => {
  it("say what turns the page and what puts the book back, and give its words to be read out", () => {
    const overlay = createOverlay(() => "E");
    const state = led({ x: 9_100, z: 5_950 });
    const look = (book: number, opening: number): Look => ({
      at: { book, kind: "book", opening, turned: 1 },
      near: 1,
      since: 1,
    });
    const last = (library[0]?.pages.length ?? 1) - 1;
    overlay.show(state, 0, look(0, 0));
    expect(byId("prompt").textContent).toBe(`E ${readingWords.more}`);
    const page = byId("reading").textContent;
    expect(page).toContain(library[0]?.title);
    expect(page).toContain(library[0]?.pages[0]?.words);
    overlay.show(state, 0, look(0, last));
    expect(byId("prompt").textContent).toBe(`E ${readingWords.last}`);
    // A book that is not there reads as nothing, and breaks nothing.
    overlay.show(state, 0, look(99, 0));
    expect(byId("reading").textContent).toBe(". ");
    // A clue is on its scroll, so its line over the screen is for the ear.
    const clue: Look = { at: { index: 0, kind: "clue" }, near: 1, since: 1 };
    overlay.show(state, 0, clue);
    expect(byId("reading").textContent).toBe("");
    expect(byId("toast").dataset.read).toBe("true");
    overlay.show(state, 0);
    expect(byId("toast").dataset.read).toBe("false");
    // Sat on a chair of the porch, it keeps to its own place.
    const chair = things.findIndex(({ id }) => id === "porchchair");
    const { x = 0, z = 0 } = things[chair] ?? {};
    const near = led({ tick: 9, x, z: z - 700 });
    overlay.show(near, 0);
    const sat = { ...near, news: news("thing", String(chair), 10), tick: 10 };
    overlay.show(sat, 0, null, { x: 0.5, y: 0.4 });
    expect(byId("prompt").textContent).toBe(`E ${seatedWords.seat}`);
    expect(byId("prompt").dataset.over).toBe("false");
  });
});
