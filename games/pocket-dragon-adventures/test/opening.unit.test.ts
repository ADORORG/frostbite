// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createOpeningShow, type OpeningShow } from "../src/page/opening.ts";
import { openingSeconds, titleAt } from "../src/view/opening/opening.ts";
import { byId, loadPage } from "./support/dom.ts";

// The opening as the page plays it: once, the fire and the leap, then the title; a key or a tap skips to the title and then past it, and
// the press that skips does nothing else. Never where motion is kept down.
beforeEach(() => {
  loadPage();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

// Plays it on from one moment to another, a picture at a time; returns where it has come to.
const play = (
  show: OpeningShow,
  from: number,
  to: number,
  step = 40,
): number | null => {
  let t: number | null = null;
  for (let time = from; time <= to; time += step) t = show.at(time);
  return t;
};
const stage = (): string | undefined => byId("opening").dataset.stage;

describe("the opening", () => {
  it("plays once: the run, then the title, then out of the way", () => {
    const show = createOpeningShow(false);
    expect(show.at(0)).toBeNull();
    expect(show.pending()).toBe(true);
    show.begin(1_000);
    expect(show.pending()).toBe(false);
    expect(play(show, 1_000, 2_600)).toBeCloseTo(1.6);
    expect(stage()).toBe("run");
    expect(byId("opening").hidden).toBe(false);
    expect(byId("main").hasAttribute("data-opening")).toBe(true);
    expect(byId("opening-skip").textContent).toMatch(/skip/u);
    show.at(1_000 + titleAt * 1000 + 100);
    expect(stage()).toBe("title");
    expect(show.at(1_000 + openingSeconds * 1000)).toBeNull();
    expect(stage()).toBe("out");
    expect(byId("main").hasAttribute("data-opening")).toBe(false);
    vi.advanceTimersByTime(700);
    expect(byId("opening").hidden).toBe(true);
    show.begin(20_000);
    expect(show.at(21_000)).toBeNull();
  });

  it("gives the close-up its time, however slowly the first pictures are drawn, and then keeps to the clock", () => {
    const show = createOpeningShow(false);
    show.begin(0);
    expect(show.at(0)).toBe(0);
    // Two pictures that took most of a second each: only a short step on from the sleeping eyes.
    expect(show.at(900)).toBeCloseTo(0.05);
    expect(show.at(1_700)).toBeCloseTo(0.1);
    // It gives back no more than so much, so a slow machine is not left behind for good.
    show.at(2_700);
    const t = show.at(3_700) ?? 0;
    expect(t).toBeGreaterThan(1);
    expect((show.at(4_700) ?? 0) - t).toBeCloseTo(1);
  });

  it("has its first picture stand in for it until it begins, or is given up", () => {
    const show = createOpeningShow(false);
    expect(stage()).toBe("wait");
    expect(byId("opening").hidden).toBe(false);
    expect(byId("main").hasAttribute("data-opening")).toBe(true);
    show.wait(true);
    show.begin(0);
    show.at(10);
    show.wait(false);
    expect(stage()).toBe("run");
    loadPage();
    const given = createOpeningShow(false);
    given.drop();
    expect(given.pending()).toBe(false);
    given.begin(0);
    expect(given.at(10)).toBeNull();
    given.wait(false);
    expect(byId("opening").hidden).toBe(true);
    given.wait(true);
    expect(byId("opening").hidden).toBe(false);
  });

  it("skips to the title, then past it, each press counted once", () => {
    const show = createOpeningShow(false);
    expect(show.skip(0)).toBe(false);
    show.begin(0);
    expect(show.skip(1_000)).toBe(true);
    expect(show.skip(1_100)).toBe(true);
    const t = show.at(1_200) ?? 0;
    expect(t).toBeGreaterThan(titleAt - 0.3);
    expect(show.skip(3_000)).toBe(true);
    expect(show.at(3_100)).toBeNull();
    expect(show.skip(3_200)).toBe(true);
    expect(show.skip(9_000)).toBe(false);
  });

  it("never plays where motion is kept down", () => {
    const show = createOpeningShow(true);
    expect(show.pending()).toBe(false);
    show.begin(0);
    expect(show.at(100)).toBeNull();
    show.wait(false);
    expect(byId("opening").hidden).toBe(true);
  });
});
