// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { settled } from "../src/page/connect.ts";
import { createHud } from "../src/page/hud.ts";
import { createPack } from "../src/page/pack.ts";
import { createScreen, type ScreenFrame } from "../src/page/screen.ts";
import { createSpeech } from "../src/page/speech.ts";
import { north } from "../src/page/steer.ts";
import { startRun } from "../src/rules/state.ts";
import { firstChoice } from "../src/view/hero.ts";
import { pixelRatio, softwarePixels, tooSlow } from "../src/view/stage.ts";
import { loadPage } from "./support/dom.ts";

// What keeps a slow machine quick to answer: a picture drawn in software is a small one, and nothing is drawn that nobody would see change.
const show = vi.hoisted(() => vi.fn());
vi.mock("../src/view/view.ts", () => ({
  createDepthView: () => ({
    choose: vi.fn(),
    face: { figure: vi.fn(), now: () => null },
    forward: () => north,
    lobbyReady: () => true,
    openingReady: () => true,
    show,
  }),
}));
beforeEach(() => {
  loadPage();
  show.mockClear();
});

const frame = (chosen: number | null): ScreenFrame => {
  const state = startRun(3);
  return {
    alpha: 1,
    best: 0,
    card: null,
    lobby: { choice: firstChoice, chosen },
    previous: state,
    running: false,
    state,
    time: 0,
  };
};
const screenThat = (still: boolean) => {
  const screen = createScreen(
    createHud(),
    createPack(),
    createSpeech(() => undefined),
    still,
  );
  screen.build();
  return screen;
};

describe("a picture drawn in software", () => {
  it("never has more pixels than one can be answered through, whatever the size of the page", () => {
    for (const [width, height] of [
      [1_570, 595],
      [412, 839],
      [3_840, 2_160],
    ] as const) {
      const ratio = pixelRatio(width, height, 0.5, true);
      expect(width * height * ratio ** 2).toBeLessThanOrEqual(
        softwarePixels + 1,
      );
    }
    expect(pixelRatio(320, 180, 0.5, true)).toBe(0.5);
    // A graphics card draws as many as it is asked to.
    expect(pixelRatio(3_840, 2_160, 2, false)).toBe(2);
  });
});

describe("a machine with no graphics card", () => {
  it("plays on the map if it has few cores, and keeps the picture if it has more", () => {
    expect(tooSlow(true, 4)).toBe(true);
    expect(tooSlow(true, 8)).toBe(false);
    // With a graphics card, however few the cores.
    expect(tooSlow(false, 2)).toBe(false);
  });
});

describe("the ring, once a dragon is chosen", () => {
  it("is drawn while the leap plays, and not at all where motion is kept down", () => {
    const moving = screenThat(false);
    moving.draw(frame(null));
    moving.draw(frame(0.4));
    expect(show).toHaveBeenCalledTimes(2);
    show.mockClear();
    const still = screenThat(true);
    still.draw(frame(null));
    expect(show).toHaveBeenCalledTimes(1);
    still.draw(frame(0));
    expect(show).toHaveBeenCalledTimes(1);
  });
});

describe("the wait before the platform is greeted", () => {
  afterEach(() => vi.useRealTimers());

  it("lasts until the carousel is there and drawn, and gives up in the end", async () => {
    vi.useFakeTimers();
    let there = false;
    const over = vi.fn();
    void settled(() => there, 20_000).then(over);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(over).not.toHaveBeenCalled();
    there = true;
    await vi.advanceTimersByTimeAsync(100);
    expect(over).toHaveBeenCalledTimes(1);
    void settled(() => false, 20_000).then(over);
    await vi.advanceTimersByTimeAsync(19_000);
    expect(over).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1_200);
    expect(over).toHaveBeenCalledTimes(2);
  });
});
