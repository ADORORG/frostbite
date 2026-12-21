// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { attachButtons, noteFor } from "../src/page/buttons.ts";
import {
  attachKeyboard,
  attachTouch,
  type Hands,
} from "../src/page/controls.ts";
import { byId, loadPage, pointer } from "./support/dom.ts";

// The player's hands on a keyboard, a touch screen and the buttons under the screen, each turned into the same few calls.
function hands(running = true) {
  const calls: string[] = [];
  const note = (name: string) => () => void calls.push(name);
  const made: Hands = {
    act: note("act"),
    blast: (on) => void calls.push(`blast ${String(on)}`),
    drink: note("drink"),
    end: note("end"),
    fire: (on) => void calls.push(`fire ${String(on)}`),
    fly: (on) => void calls.push(`fly ${String(on)}`),
    hop: note("hop"),
    nova: note("nova"),
    pause: note("pause"),
    roll: note("roll"),
    running: () => running,
    start: note("start"),
    vision: note("vision"),
    steer: (push, fast) =>
      void calls.push(
        push === null
          ? "stop"
          : `steer ${String(push.x)},${String(push.y)}${fast ? " fast" : ""}`,
      ),
  };
  return { calls, made };
}
const key = (code: string, type: "keydown" | "keyup" = "keydown"): void => {
  window.dispatchEvent(new KeyboardEvent(type, { bubbles: true, code }));
};

let detach: (() => void) | null = null;
beforeEach(() => {
  loadPage();
});
afterEach(() => {
  detach?.();
  detach = null;
});

describe("the keyboard", () => {
  it("walks, runs, breathes fire, hops and flies, rolls, unleashes a nova, reaches and drinks during a run", () => {
    const { calls, made } = hands();
    detach = attachKeyboard(made);
    key("KeyW");
    key("ShiftLeft");
    key("KeyD");
    key("KeyW", "keyup");
    key("KeyD", "keyup");
    key("ShiftLeft", "keyup");
    key("KeyF");
    key("KeyF", "keyup");
    key("KeyB");
    key("KeyB", "keyup");
    key("Space");
    key("Space", "keyup");
    for (const code of [
      "KeyC",
      "KeyX",
      "KeyV",
      "KeyE",
      "KeyQ",
      "KeyP",
      "Enter",
    ])
      key(code);
    expect(calls).toEqual([
      "steer 0,1",
      "steer 0,1 fast",
      "steer 1,1 fast",
      "steer 1,0 fast",
      "stop",
      "stop",
      "fire true",
      "fire false",
      "blast true",
      "blast false",
      "hop",
      "fly true",
      "fly false",
      "roll",
      "nova",
      "vision",
      "act",
      "drink",
      "pause",
      "start",
    ]);
  });

  it("only starts and pauses outside a run", () => {
    const { calls, made } = hands(false);
    detach = attachKeyboard(made);
    for (const code of ["KeyW", "KeyF", "Space", "KeyE", "Enter"]) key(code);
    expect(calls).toEqual(["start"]);
  });
});

describe("the touch screen", () => {
  it("walks with a drag (running when dragged far), reaches with a tap, and starts a run with a tap", () => {
    const { calls, made } = hands();
    const screen = byId<HTMLCanvasElement>("screen");
    const main = byId("main");
    detach = attachTouch(screen, main, made);
    pointer(screen, "pointerdown", { x: 100, y: 100 });
    pointer(screen, "pointermove", { x: 104, y: 100 });
    pointer(screen, "pointermove", { x: 100, y: 70 });
    pointer(screen, "pointermove", { x: 100, y: 10 });
    pointer(screen, "pointerup", { x: 100, y: 10 });
    pointer(screen, "pointerdown", { x: 50, y: 50 });
    pointer(screen, "pointerup", { x: 51, y: 50 });
    pointer(screen, "pointerdown", { kind: "mouse", x: 50, y: 50 });
    for (const where of [".potion", "#plasma-meter", "#vision-eye"]) {
      const target = main.querySelector(where);
      if (target !== null) pointer(target, "pointerdown");
    }
    expect(calls).toEqual([
      "steer 0,30",
      "steer 0,90 fast",
      "stop",
      "act",
      "drink",
      "nova",
      "vision",
    ]);
    const buttons = main.querySelectorAll("button");
    const labels = [...buttons].map((button) => button.textContent);
    expect(labels).toEqual(
      expect.arrayContaining(["Fire", "Hop", "Roll", "Blast"]),
    );
  });

  it("starts a run with a tap when none is going", () => {
    const { calls, made } = hands(false);
    const screen = byId<HTMLCanvasElement>("screen");
    detach = attachTouch(screen, byId("main"), made);
    pointer(screen, "pointerdown", { x: 10, y: 10 });
    pointer(screen, "pointerup", { x: 10, y: 10 });
    pointer(screen, "pointerup", { id: 9, x: 10, y: 10 });
    expect(calls).toEqual(["start"]);
  });
});

describe("the buttons under the screen", () => {
  it("offer only what can be done now, and never move", () => {
    const { calls, made } = hands();
    const buttons = attachButtons(made);
    buttons.show("running");
    expect(byId<HTMLButtonElement>("start").hidden).toBe(true);
    expect(byId<HTMLButtonElement>("hop").disabled).toBe(false);
    expect(byId("main").classList.contains("running")).toBe(true);
    byId<HTMLButtonElement>("start").disabled = false;
    for (const id of [
      "hop",
      "roll",
      "nova",
      "act",
      "drink",
      "end",
      "pause",
      "start",
    ])
      byId(id).click();
    const fire = byId("fire");
    pointer(fire, "pointerdown");
    pointer(fire, "pointerup");
    vi.useFakeTimers();
    fire.dispatchEvent(new MouseEvent("click", { detail: 0 }));
    vi.advanceTimersByTime(700);
    vi.useRealTimers();
    fire.dispatchEvent(new MouseEvent("click", { detail: 1 }));
    expect(calls).toEqual([
      "hop",
      "roll",
      "nova",
      "act",
      "drink",
      "end",
      "pause",
      "start",
      "fire true",
      "fire false",
      "fire true",
      "fire false",
    ]);
    buttons.show("over");
    expect(byId<HTMLButtonElement>("hop").disabled).toBe(true);
    expect(byId<HTMLButtonElement>("start").hidden).toBe(false);
  });

  it("say how to begin, and how to play", () => {
    expect(noteFor("ready")).toMatch(/start the quest/u);
    expect(noteFor("running")).toMatch(/fire/u);
    expect(noteFor("over")).toBe("");
    expect(noteFor("ending")).toBe("");
  });
});
