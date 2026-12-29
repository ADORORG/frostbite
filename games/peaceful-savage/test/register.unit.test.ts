// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { factsOf, setOf } from "../src/card/facts.ts";
import { dots, registered, strip } from "../src/card/fine-print.ts";
import { cardWide } from "../src/card/metals.ts";
import {
  type Entry,
  entryOf,
  letters,
  numberOf,
  since,
} from "../src/card/register.ts";
import { stage } from "../src/card/scene.ts";
import { createCardPanel } from "../src/page/card-panel.ts";
import { createRegistrar, playedOn } from "../src/page/registrar.ts";
import { byId, loadPage } from "./support/dom.ts";
import { drawing, noDrawing } from "./support/pen.ts";
import { led } from "./support/states.ts";

const entry: Omit<Entry, "version"> = {
  card: 3,
  colour: 88,
  copy: 7,
  device: 201,
  grade: 7_412,
  healed: 4,
  kind: 1,
  lead: 3,
  level: 5,
  made: 31_000_000,
  score: 8_650,
  seconds: 912,
  session: 40_000,
  threads: 6,
};
const at = Date.UTC(2026, 11, 25, 21);
const words = { id: "sparky", line: "A line.", title: "Sparky is found" };

beforeEach(loadPage);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the number of a copy", () => {
  it("opens again to everything that was sealed in it, however it is typed", () => {
    const number = numberOf(entry);
    expect(number).toMatch(
      /^([0-9A-HJKMNP-TV-Z]{4} ){7}[0-9A-HJKMNP-TV-Z]{4}$/,
    );
    expect(entryOf(number)).toEqual({ ...entry, version: 1 });
    const typed = number
      .toLowerCase()
      .replaceAll(" ", "-")
      .replaceAll("0", "o")
      .replaceAll("1", "l");
    expect(entryOf(` ${typed} `)).toEqual(entryOf(number));
  });

  it("shares next to nothing with that of a copy made a second later", () => {
    const [one, two] = [entry, { ...entry, made: entry.made + 1 }].map(
      (made) => [...numberOf(made).replaceAll(" ", "")],
    );
    const same = (one ?? []).filter((letter, k) => letter === two?.[k]).length;
    expect(same).toBeLessThan(8);
  });

  it("is refused with any one letter changed, any two changed about, cut short, or made up", () => {
    const flat = numberOf(entry).replaceAll(" ", "");
    for (let k = 0; k < flat.length; k += 1)
      for (const letter of letters) {
        if (letter === flat[k]) continue;
        expect(
          entryOf(flat.slice(0, k) + letter + flat.slice(k + 1)),
        ).toBeNull();
      }
    for (let k = 1; k < flat.length; k += 1) {
      const [a, b] = [flat[k - 1] ?? "", flat[k] ?? ""];
      if (a !== b)
        expect(
          entryOf(flat.slice(0, k - 1) + b + a + flat.slice(k + 1)),
        ).toBeNull();
    }
    for (const made of ["", "hello", flat.slice(1), `${flat}0`, "0".repeat(32)])
      expect(entryOf(made)).toBeNull();
    expect(entryOf(`U${flat.slice(1)}`)).toBeNull();
  });

  it("holds the most it can of what is too much for it, and nothing below nought", () => {
    const read = entryOf(numberOf({ ...entry, score: 1e9, seconds: -4 }));
    expect(read?.score).toBe(2 ** 17 - 1);
    expect(read?.seconds).toBe(0);
  });
});

describe("the registrar", () => {
  it("writes down the card, the run and how it stood, and the moment it was made", () => {
    const state = led({ lead: "zora", score: 4_200, seed: 99 });
    const number = createRegistrar(() => at)(factsOf(state, words));
    const read = entryOf(number);
    expect(read).toMatchObject({ copy: 1, grade: 0, score: 4_200 });
    expect(setOf[read?.card ?? -1]).toBe("sparky");
    expect(((read?.made ?? 0) + since) * 1_000).toBe(at);
    expect(read?.lead).toBeGreaterThan(0);
  });

  it("never gives the same number twice, though the clock stands still, and knows a run again", () => {
    const give = createRegistrar(() => at);
    const facts = factsOf(led({ seed: 5 }), words);
    const given = Array.from({ length: 60 }, () => give(facts));
    expect(new Set(given).size).toBe(60);
    const runs = given.map((number) => entryOf(number)?.session);
    expect(new Set(runs).size).toBe(1);
    const other = entryOf(give(factsOf(led({ lead: null, seed: 6 }), words)));
    expect(other?.session).not.toBe(runs[0]);
    expect(other?.lead).toBe(0);
  });

  it("knows a phone, a tablet and a computer apart, and nothing nearer than one in 256", () => {
    const on = (width: number, height: number, touches: number) => {
      vi.stubGlobal("screen", { height, width });
      vi.stubGlobal("navigator", { maxTouchPoints: touches });
      return playedOn();
    };
    expect(on(390, 844, 5).kind).toBe(1);
    expect(on(1_024, 768, 5).kind).toBe(2);
    expect(on(1_920, 1_080, 0).kind).toBe(3);
    // Held on its side it is the same phone.
    expect(on(844, 390, 5)).toEqual(on(390, 844, 5));
    expect(on(390, 844, 5).device).toBeLessThan(256);
  });
});

describe("the fine print", () => {
  it("is in the strip under the picture, clear of the medal, with the number in letters and in dots", () => {
    expect(strip.y).toBeGreaterThan(stage.y + stage.h);
    // The title's letters begin lower than this.
    expect(strip.y + strip.h).toBeLessThan(940);
    expect(strip.x + strip.w).toBeLessThan(dots.x);
    expect(dots.x + 32 * dots.each).toBeLessThan(cardWide - 200);
    const { written } = drawing();
    const [canvas, front] = [0, 1].map(() => document.createElement("canvas"));
    if (canvas === undefined || front === undefined) throw new Error("none");
    const number = numberOf(entry);
    expect(registered(canvas, front, number, "gold")).toBe(canvas);
    expect(written).toEqual([number]);
    // A number that is not one is not printed.
    expect(registered(canvas, front, "nonsense", "gold")).toBe(front);
    noDrawing();
    expect(registered(canvas, front, number, "gold")).toBe(front);
  });

  it("is new each time a card is held up, and after each time it is saved", async () => {
    const { written } = drawing();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (name) => names.push(name),
    );
    const panel = createCardPanel({ number: createRegistrar(() => at) });
    const canvas = () => document.createElement("canvas");
    const card = {
      faces: { back: canvas(), front: canvas() },
      facts: factsOf(led(), words),
      photo: canvas(),
    };
    panel.open([card]);
    byId("card-download").click();
    await vi.waitFor(() => expect(names).toHaveLength(1));
    byId("card-download").click();
    await vi.waitFor(() => expect(names).toHaveLength(2));
    panel.close();
    panel.open([card]);
    const numbers = written.filter((line) => entryOf(line) !== null);
    expect(numbers).toHaveLength(4);
    expect(new Set(numbers).size).toBe(4);
    expect(byId<HTMLImageElement>("card-image").alt).toContain(numbers[3]);
    // Each file is named for the number that is on it.
    expect(names).toEqual(
      numbers
        .slice(0, 2)
        .map(
          (number) =>
            `peaceful-savage-sparky-is-found-card-${number.slice(0, 9).replace(" ", "")}.png`,
        ),
    );
  });
});
