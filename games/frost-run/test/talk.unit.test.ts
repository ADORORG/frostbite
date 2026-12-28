// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RunState } from "../src/rules/types.ts";
import { hints, lines } from "../src/script/lines.ts";
import { createHelp, goalOf, hintFor, patience } from "../src/ui/lost.ts";
import {
  createSpeech,
  type Hand,
  piecesOf,
  type Speech,
} from "../src/ui/speech.ts";
import { createTelling } from "../src/ui/telling.ts";
import { heroWords } from "../src/words.ts";
import { playBot, strong } from "./support/bot.ts";
import { frames } from "./support/view.ts";
import { start, step } from "./support/rules.ts";

let box: HTMLElement;
let hand: Hand = "keys";
let speech: Speech;
const voice = vi.fn();
const shown = () => box.querySelector(".speech-line")?.textContent ?? "";
const later = (ms: number) => {
  for (let gone = 0; gone < ms; gone += 20) speech.update(20);
};
beforeEach(() => {
  box = document.createElement("div");
  hand = "keys";
  voice.mockClear();
  speech = createSpeech(box, () => hand);
  speech.speaker({ face: null, name: "Pip", voice });
});

describe("the speaking box", () => {
  it("says a line a letter at a time in a voice, reads it out whole, and goes away", () => {
    speech.say({ text: "Off we scamper!" });
    speech.update(200);
    expect(box.hidden).toBe(false);
    expect(shown()).toBe("Off ");
    expect(box.querySelector(".speech-heard")?.textContent).toBe(
      "Off we scamper!",
    );
    later(1000);
    expect(shown()).toBe("Off we scamper!");
    expect(voice).toHaveBeenCalled();
    later(4000);
    expect(box.hidden).toBe(true);
  });

  it("draws a move as whatever makes it in the hand the player has", () => {
    const capOf = (now: Hand) =>
      piecesOf("Then {hop} over {it}", now).map(({ cap, text }) =>
        cap ? `[${text}]` : text,
      );
    expect(capOf("keys")).toEqual(["Then ", "[Space]", " over ", "it"]);
    expect(capOf("thumbs")[1]).toBe("[HOP]");
    expect(capOf("pad")[1]).toBe("[A]");
    expect(capOf("shapes")[1]).toBe("[✕]");
    hand = "thumbs";
    speech.say({ text: "Quick, {hop}!" });
    later(600);
    expect(box.querySelector("kbd")?.textContent).toBe("HOP");
  });

  it("has one voice at a time: danger cuts in, small talk gives way, and the rest waits its turn", () => {
    expect(speech.say({ text: "A long and calm remark." })).toBe(true);
    expect(speech.say({ light: true, text: "By the way" })).toBe(false);
    speech.say({ text: "And then this." });
    later(200);
    expect(shown()).toMatch(/^A lo/u);
    speech.say({ mood: "urgent", text: "Look out!" });
    later(400);
    expect(shown()).toBe("Look out!");
    later(4000);
    expect(shown()).toBe("And then this.");
    speech.quiet();
    expect(box.hidden).toBe(true);
    speech.say({ light: true, text: "Small talk" });
    speech.say({ text: "Something of use" });
    later(900);
    expect(shown()).toBe("Something of use");
  });
});

describe("the help for whoever is lost", () => {
  const state = step(start(5), "lead", 0);
  it("comes in stages while nothing is taken, and starts over when something is", () => {
    const help = createHelp();
    expect(help.update(state, 1).level).toBe(0);
    const first = help.update(state, patience);
    expect(first.level).toBe(1);
    expect(first.say).not.toBeNull();
    expect(help.update(state, 0.1).say).toBeNull();
    expect(help.update(state, patience).level).toBe(2);
    expect(help.update(state, patience)).toMatchObject({ bright: 1, level: 3 });
    const one = goalOf(state);
    const taken: RunState = {
      ...state,
      items: state.items.map((item) =>
        item === one ? { ...item, takenAt: 1 } : item,
      ),
    };
    expect(help.update(taken, 0.1)).toMatchObject({ bright: 0, level: 0 });
    help.reset();
    expect(help.update({ ...state, phase: "over" }, 1).goal).toBeNull();
  });

  it("lights the last few of a round at once", () => {
    const few = { ...state, items: state.items.slice(0, 3) };
    expect(createHelp().update(few, 0.1)).toMatchObject({
      bright: 1,
      level: 2,
    });
  });

  it("says the thing that would help with the treasure that is next", () => {
    const [item] = state.items;
    if (item === undefined) throw new Error("no treasure");
    const near = { ...item, x: state.player.x, y: state.player.y };
    expect(hintFor({ ...near, ghost: true }, state)).toBe("ghost");
    expect(hintFor({ ...near, ghost: false, kind: "key" }, state)).toBe("key");
    expect(hintFor({ ...near, ghost: false, x: 90_000 }, state)).toBe("far");
    const shut = { brokenAt: -1, x: 0, y: 0 };
    const crates = { ...state, crates: [shut as never] };
    expect(hintFor({ ...near, crate: 0 }, crates)).toBe("crate");
    const cages = { ...state, cages: [shut as never] };
    expect(hintFor({ ...near, cage: 0 }, cages)).toBe("cage");
  });
});

describe("what the heroes say", () => {
  it("is each hero's own, short enough to read on the run", () => {
    const all = Object.values(lines).flatMap((each) => Object.values(each));
    expect(new Set(all).size).toBe(all.length);
    for (const line of [...all, ...Object.values(hints)])
      expect(line.length).toBeLessThan(72);
    expect(Object.keys(lines).sort()).toEqual(Object.keys(heroWords).sort());
  });

  it("tells a whole run: how it begins, each new trick, danger once, and the end", () => {
    const said: string[] = [];
    const telling = createTelling({
      quiet: () => undefined,
      say: ({ text }) => {
        said.push(text);
        return true;
      },
      speaker: () => undefined,
      update: () => undefined,
    });
    const { inputs, state } = playBot(1004, 4, strong);
    telling.begin("volt");
    for (const [, now] of frames(1004, inputs)) telling.watch(now, null);
    expect(said).toContain(lines.volt.begin);
    expect(said.indexOf(hints.snowball)).toBeGreaterThan(
      said.indexOf(lines.volt.begin),
    );
    expect(said).toContain(hints.learnSound);
    expect(said).toContain(hints.learnPowers);
    expect(said.at(-1)).toBe(state.won ? lines.volt.won : lines.volt.lost);
    for (const hint of Object.values(hints))
      expect(said.filter((text) => text === hint).length).toBeLessThan(2);
  });
});
