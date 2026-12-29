// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { createApp, type App } from "../src/app.ts";
import { guide } from "../src/guide.ts";
import type { AppOptions } from "../src/app-live.ts";
import { createHud } from "../src/ui/hud.ts";
import { words } from "../src/ui/words.ts";

// How a run begins, as the arcade asks of every game: nothing moves on before the player's first press, that press starts the run, and what
// the page says of it (Pause is there exactly while a run is) is true all the way to the card after it.

interface Started {
  readonly app: App;
  readonly ui: HTMLElement;
  // How often the platform was asked for a run; and lets it answer.
  readonly asked: () => number;
  answer(): Promise<void>;
  frame(dt?: number): void;
  paused: boolean;
}

function start(): Started {
  const ui = document.createElement("div");
  let time = 0;
  const waiting: (() => void)[] = [];
  const startRun = vi.fn<AppOptions["startRun"]>(
    () =>
      new Promise((resolve) =>
        waiting.push(() => resolve({ runId: "run", seed: 5 })),
      ),
  );
  const nothing = (): void => undefined;
  const app = createApp({
    bling: () => 0,
    controls: nothing,
    earned: nothing,
    face: nothing,
    finishRun: () => Promise.resolve(),
    hands: {
      lookOn: nothing,
      pad: nothing,
      poll: nothing,
      says: nothing,
      stick: () => -1,
      turned: () => [0, 0],
    },
    hud: createHud(),
    legends: () => false,
    money: nothing,
    music: nothing,
    paused: () => made.paused,
    random: () => 0.4,
    sfx: nothing,
    show: null,
    startRun,
    ui,
  });
  const made: Started = {
    answer: async () => {
      for (const one of waiting.splice(0)) one();
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
    app,
    asked: () => startRun.mock.calls.length,
    frame(dt = 0.1) {
      time += dt;
      app.frame(dt, time);
    },
    paused: false,
    ui,
  };
  return made;
}

describe("the start of a run", () => {
  it("waits for the first press, whatever else is pressed and however long it is", () => {
    const at = start();
    for (let frame = 0; frame < 400; frame += 1) at.frame();
    for (const key of ["left", "back", "tab", "1"]) at.app.key(key);
    at.frame();
    expect(at.ui.childElementCount).toBe(0);
    expect(at.asked()).toBe(0);
    expect(at.app.standing()).toEqual({
      quiet: true,
      running: false,
      startable: true,
      waiting: true,
    });
    expect(guide.start).toMatch(/ENTER/);
  });

  it("begins on that press at once, with the opening on the way before the platform has answered", async () => {
    for (const press of [
      (app: App) => app.key("enter"),
      (app: App) => app.press(0),
    ]) {
      const at = start();
      at.frame();
      press(at.app);
      at.frame();
      expect(at.ui.querySelector(".opening")).not.toBeNull();
      expect(at.app.standing()).toMatchObject({
        quiet: true,
        running: false,
        waiting: false,
      });
      await at.answer();
      expect(at.app.standing()).toMatchObject({
        quiet: true,
        running: true,
        startable: false,
      });
      expect(at.asked()).toBe(1);
    }
  });

  it("holds the opening while the game is paused", () => {
    const at = start();
    at.app.key("enter");
    at.frame();
    at.paused = true;
    for (let frame = 0; frame < 600; frame += 1) at.frame();
    expect(at.ui.querySelector(".opening.stage0")).not.toBeNull();
    at.paused = false;
    for (let frame = 0; frame < 600; frame += 1) at.frame();
    expect(at.ui.querySelector(".gate")).not.toBeNull();
  });

  it("stays at the gate until the platform has given the run, and asks fate once however often it is pressed", async () => {
    const at = start();
    at.app.key("enter");
    at.frame();
    at.app.key("enter");
    at.frame();
    at.app.key("enter");
    at.app.key("enter");
    at.app.key("enter");
    at.frame();
    expect(at.ui.querySelector(".gate")).not.toBeNull();
    await at.answer();
    at.frame();
    expect(at.ui.textContent).toContain(words.fate);
    expect(at.asked()).toBe(1);
  });

  it("keeps the run it has when the player goes back to the title and on to the gate again", async () => {
    const at = start();
    at.app.key("enter");
    await at.answer();
    at.frame();
    at.app.key("enter");
    at.app.key("back");
    at.frame();
    expect(at.app.standing().startable).toBe(true);
    at.app.key("enter");
    at.frame();
    expect(at.ui.querySelector(".gate")).not.toBeNull();
    expect(at.asked()).toBe(1);
  });
});
