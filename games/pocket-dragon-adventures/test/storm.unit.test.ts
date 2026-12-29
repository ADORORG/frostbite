// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { soundOf, wordsOf } from "../src/feedback.ts";
import { createCue } from "../src/page/cue.ts";
import { north } from "../src/page/steer.ts";
import { burnFrom, burnSeconds, createStorm } from "../src/page/storm.ts";
import { escapeScene } from "../src/rules/constants.ts";
import { collapseStart } from "../src/rules/escape.ts";
import { guideCalm } from "../src/rules/guide.ts";
import { cracks, runMiddle } from "../src/rules/level.ts";
import { startRun } from "../src/rules/state.ts";
import type { PlayState } from "../src/rules/types.ts";
import { clues, cueWords, scrollClues, toasts } from "../src/script/lines.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";

// The title's storm (lightning, flame and embers), the escape's cue card, and what the player hears and reads for each piece of news.
let drawn = recorder();
beforeEach(() => {
  loadPage();
  drawn = recorder();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => drawn.context as never,
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const title = this.id === "opening-title";
      const quest = this.id === "opening-quest";
      return {
        bottom: title ? 200 : quest ? 260 : 500,
        height: title ? 100 : quest ? 30 : 500,
        left: title || quest ? 200 : 0,
        right: title || quest ? 700 : 900,
        top: title ? 100 : quest ? 230 : 0,
        width: title || quest ? 500 : 900,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      };
    },
  );
});

describe("the title's storm", () => {
  it("strikes lightning at the title, then burns the subtitle in with flame and embers that rise and die away", () => {
    const storm = createStorm(
      byId<HTMLCanvasElement>("opening-storm"),
      byId("opening-title"),
      byId("opening-quest"),
    );
    storm.draw(0.08);
    const bolts = drawn.fills.filter((fill) => fill.kind === "line").length;
    expect(bolts).toBeGreaterThan(6);
    drawn.fills.length = 0;
    storm.draw(0.4);
    expect(drawn.fills.filter((fill) => fill.kind === "line")).toHaveLength(0);
    // Through the burn: flames along its edge and embers thrown up.
    for (let t = burnFrom; t < burnFrom + burnSeconds * 1.7; t += 1 / 30)
      storm.draw(t);
    drawn.fills.length = 0;
    storm.draw(burnFrom + burnSeconds * 1.7 + 0.03);
    expect(
      drawn.fills.filter((fill) => fill.kind === "box").length,
    ).toBeGreaterThan(5);
    storm.clear();
    drawn.fills.length = 0;
    storm.draw(5);
    expect(
      drawn.fills.filter((fill) => fill.kind === "box").length,
    ).toBeLessThan(3);
  });

  it("draws nothing where the canvas gives no context", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const storm = createStorm(
      byId<HTMLCanvasElement>("opening-storm"),
      byId("opening-title"),
      byId("opening-quest"),
    );
    expect(() => {
      storm.draw(0.1);
      storm.clear();
    }).not.toThrow();
  });
});

const escaping = (more: Partial<PlayState>): PlayState => ({
  ...startRun(1),
  eggs: 0b111,
  escapeAt: 0,
  front: collapseStart,
  phase: "escape",
  tick: escapeScene + guideCalm + 5,
  world: 40,
  z: runMiddle,
  ...more,
});

describe("the escape's cue card", () => {
  it("names the next danger and its key, flashes when it is time, and goes away outside the escape and in its opening scene", () => {
    const cue = createCue();
    const [, to = 0] = cracks[0] ?? [];
    cue.show(escaping({ x: to + 700 }), north);
    expect(byId("cue").hidden).toBe(false);
    expect(byId("cue").dataset.cue).toBe("hop");
    expect(byId("cue").classList.contains("now")).toBe(true);
    expect(byId("cue-word").textContent).toBe(cueWords.hop);
    expect(byId("cue-key").textContent).not.toBe("");
    cue.show(escaping({ x: -60_000 }), north);
    expect(byId("cue").dataset.cue).toBe("run");
    expect(byId("cue").classList.contains("now")).toBe(false);
    cue.show(escaping({ tick: 10 }), north);
    expect(byId("cue").hidden).toBe(true);
    cue.show(startRun(1), north);
    expect(byId("cue").hidden).toBe(true);
  });
});

describe("what the news sounds and reads like", () => {
  it("plays a footstep by the ground underfoot, and reads clues, toasts or nothing", () => {
    // Several of each, so no two steps running sound the same.
    for (const [ground, sound] of [
      ["water", "water"],
      ["stone", "stone"],
      ["gravel", "gravel"],
      ["grass", "grass"],
      ["moss", "moss"],
    ] as const) {
      const two = [1, 2].map(() => soundOf({ ground, kind: "step" }));
      expect(two[0]).not.toBe(two[1]);
      for (const one of two) expect(one?.startsWith(sound)).toBe(true);
    }
    expect(soundOf({ ground: "water", kind: "landed" })).toBe("splash");
    expect(soundOf({ ground: "stone", kind: "landed" })).toBe("land");
    expect(soundOf({ kind: "wall" })).toBe("crumble");
    expect(soundOf({ index: 2, kind: "scroll" })).toBe("scroll");
    expect(soundOf({ kind: "drink" })).toBeNull();
    expect(wordsOf({ index: 1, kind: "rune" })).toEqual({ clue: clues[1] });
    expect(wordsOf({ index: 4, kind: "scroll" })).toEqual({
      clue: scrollClues[4],
    });
    expect(wordsOf({ ground: "stone", kind: "step" })).toEqual({});
    expect(wordsOf({ kind: "plasma" })).toEqual({});
    expect(wordsOf({ kind: "hatched" })).toEqual({});
    expect(wordsOf({ kind: "wall" })).toEqual({ toast: toasts.wall });
    expect(wordsOf({ index: 9, kind: "rune" })).toEqual({ clue: "" });
    expect(wordsOf({ index: 9, kind: "scroll" })).toEqual({ clue: "" });
  });
});
