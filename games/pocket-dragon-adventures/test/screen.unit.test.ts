// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { guide } from "../src/guide.ts";
import {
  attachBadges,
  holdBadges,
  learnBadges,
  unlockedOf,
} from "../src/page/badges.ts";
import { element } from "../src/page/elements.ts";
import { createHud } from "../src/page/hud.ts";
import { createPack } from "../src/page/pack.ts";
import { createScreen } from "../src/page/screen.ts";
import { createSpeech } from "../src/page/speech.ts";
import { north } from "../src/page/steer.ts";
import { startRun } from "../src/rules/state.ts";
import { byId, loadPage, recorder } from "./support/dom.ts";

// The screen where there is no WebGL 2 (as in these tests): the flat map on the screen's own canvas, the readouts over it, and the card;
// and the badges' medallions and their counter.
let drawn = recorder();
beforeEach(() => {
  loadPage();
  drawn = recorder();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => drawn.context as never,
  );
});

describe("the badges", () => {
  it("wait for a scene, or a find held up, to be over before they are shown", () => {
    const given: string[] = [];
    const medals = holdBadges((id) => given.push(id));
    const calm = { ...startRun(2), tick: 500 };
    const scene = { ...calm, moment: 1, momentAt: 495 };
    medals.earn("light-the-way");
    medals.show(scene, false);
    medals.show(calm, true);
    expect(given).toEqual([]);
    medals.earn("first-rune");
    medals.show(calm, false);
    medals.show(calm, false);
    expect(given).toEqual(["light-the-way", "first-rune"]);
    medals.earn("hatched");
    medals.show({ ...scene, ended: true }, false);
    expect(given).toHaveLength(3);
  });
});

describe("the screen without WebGL 2", () => {
  it("plays on the flat map, with the readouts and the card over it", () => {
    const screen = createScreen(
      createHud(),
      createPack(),
      createSpeech(() => undefined),
    );
    expect(screen.build()).toBe(false);
    expect(byId("world").hidden).toBe(true);
    const state = startRun(3);
    screen.draw({
      alpha: 1,
      best: 120,
      card: guide,
      previous: state,
      running: false,
      state,
      time: 0,
    });
    expect(drawn.fills.length).toBeGreaterThan(30);
    expect(byId("best").textContent).toBe("120");
    expect(screen.forward()).toEqual(north);
  });

  it("draws nothing before it is built", () => {
    const screen = createScreen(
      createHud(),
      createPack(),
      createSpeech(() => undefined),
    );
    const state = startRun(3);
    screen.draw({
      alpha: 1,
      best: 0,
      card: null,
      previous: state,
      running: true,
      state,
      time: 0,
    });
    expect(drawn.fills.some((fill) => fill.colour === "#061012")).toBe(false);
  });
});

describe("the page's elements", () => {
  it("are found by id and kind, and a missing one stops the page", () => {
    expect(element("main", "main").id).toBe("main");
    expect(() => element("nowhere", "div")).toThrow(/Missing #nowhere/u);
    expect(() => element("main", "div")).toThrow(/Missing #main/u);
  });
});

describe("the badges", () => {
  it("count what the platform lists as earned, and learn each title", async () => {
    const badges = attachBadges();
    const listed = [
      { id: "first-flame", status: "unlocked", title: "First flame" },
      { id: "hatched", status: "locked", title: "Hatched!" },
    ];
    const { earned, titles } = await learnBadges(badges, {
      milestones: { list: async () => listed },
    });
    expect(titles.get("hatched")).toBe("Hatched!");
    expect(unlockedOf(listed)).toEqual(["first-flame"]);
    expect(earned).toEqual(["first-flame"]);
    const none = await learnBadges(badges, {
      milestones: { list: () => Promise.reject(new Error("offline")) },
    });
    expect(none.titles.size).toBe(0);
    badges.earn("violet-egg", "The violet egg");
    expect(byId("readouts").textContent).toMatch(/40/u);
  });
});
