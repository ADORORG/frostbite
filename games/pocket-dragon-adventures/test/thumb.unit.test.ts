// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { attachTouch } from "../src/page/thumb.ts";
import { byId, loadPage, pointer } from "./support/dom.ts";
import { hands } from "./support/hands.ts";

let detach: (() => void) | null = null;
beforeEach(() => {
  loadPage();
});
afterEach(() => {
  detach?.();
  detach = null;
});

describe("the touch screen", () => {
  it("walks with a drag (running when dragged far), reaches with a tap, and starts a run with a tap", () => {
    const { calls, made } = hands();
    const screen = byId<HTMLCanvasElement>("screen");
    const main = byId("main");
    detach = attachTouch(main, made);
    pointer(screen, "pointerdown", { x: 100, y: 100 });
    pointer(screen, "pointermove", { x: 104, y: 100 });
    pointer(screen, "pointermove", { x: 100, y: 70 });
    pointer(screen, "pointermove", { x: 100, y: 10 });
    pointer(screen, "pointerup", { x: 100, y: 10 });
    pointer(screen, "pointerdown", { x: 50, y: 50 });
    pointer(screen, "pointerup", { x: 51, y: 50 });
    pointer(screen, "pointerdown", { kind: "mouse", x: 50, y: 50 });
    for (const where of [".potion", "#plasma-meter", "#vision-eye", "#flute"]) {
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
      "call",
    ]);
    const buttons = main.querySelectorAll("button");
    const labels = [...buttons].map((button) => button.textContent);
    expect(labels).toEqual(
      expect.arrayContaining(["Fire", "Hop", "Roll", "Blast"]),
    );
  });

  it("shows a thumb pad where the thumb lands, its knob following the drag, trailing a far drag, gone when the thumb lifts", () => {
    const { calls, made } = hands();
    const screen = byId<HTMLCanvasElement>("screen");
    const pad = byId("thumb-pad");
    const knob = pad.querySelector<HTMLElement>(".thumb-knob");
    detach = attachTouch(byId("main"), made);
    // It waits as a hint until the first thumb steers.
    expect(pad.dataset.hint).toBe("true");
    pointer(screen, "pointerdown", { x: 200, y: 150 });
    expect(pad.hidden).toBe(false);
    expect(pad.dataset.hint).toBe("false");
    expect([pad.style.left, pad.style.top]).toEqual(["200px", "150px"]);
    pointer(screen, "pointermove", { x: 230, y: 150 });
    expect(knob?.style.transform).toBe("translate(30px, 0px)");
    expect(pad.dataset.fast).toBe("false");
    pointer(screen, "pointermove", { x: 200, y: 60 });
    expect(knob?.style.transform).toBe("translate(0px, -44px)");
    expect(pad.dataset.fast).toBe("true");
    // Dragged far past the ring, the ring follows: it stays 110 pixels behind the thumb.
    pointer(screen, "pointermove", { x: 200, y: 0 });
    expect(pad.style.top).toBe("110px");
    pointer(screen, "pointerup", { x: 200, y: 0 });
    expect(pad.hidden).toBe(true);
    expect(calls).toEqual([
      "steer 30,0",
      "steer 0,90 fast",
      "steer 0,110 fast",
      "stop",
    ]);
  });

  it("only lets go of a finger the browser takes away, and keeps the page from scrolling under it", () => {
    const { calls, made } = hands();
    const screen = byId<HTMLCanvasElement>("screen");
    detach = attachTouch(byId("main"), made);
    pointer(screen, "pointerdown", { x: 200, y: 150 });
    pointer(screen, "pointermove", { x: 260, y: 150 });
    pointer(screen, "pointercancel", { x: 260, y: 150 });
    pointer(screen, "pointerdown", { x: 100, y: 100 });
    pointer(screen, "pointercancel", { x: 100, y: 100 });
    expect(calls).toEqual(["steer 60,0", "stop"]);
    const swipe = new Event("touchmove", { bubbles: true, cancelable: true });
    screen.dispatchEvent(swipe);
    expect(swipe.defaultPrevented).toBe(true);
    const fixed = new Event("touchstart", { cancelable: false });
    screen.dispatchEvent(fixed);
    expect(fixed.defaultPrevented).toBe(false);
  });

  it("walks whichever canvas of the picture is on top, but not from a button or a panel over it", () => {
    const { calls, made } = hands();
    detach = attachTouch(byId("main"), made);
    // In Safari the three-dimensional picture lies above the screen, and takes the finger.
    for (const on of ["world", "screen", "stage"]) {
      pointer(byId(on), "pointerdown", { x: 100, y: 100 });
      pointer(byId(on), "pointermove", { x: 130, y: 100 });
      pointer(byId(on), "pointerup", { x: 130, y: 100 });
    }
    expect(calls).toEqual(Array(3).fill(["steer 30,0", "stop"]).flat());
    for (const on of ["lobby-choose", "examine", "pack-toggle"]) {
      pointer(byId(on), "pointerdown", { x: 100, y: 100 });
      pointer(byId(on), "pointermove", { x: 130, y: 100 });
      pointer(byId(on), "pointerup", { x: 130, y: 100 });
      const press = new Event("touchstart", {
        bubbles: true,
        cancelable: true,
      });
      byId(on).dispatchEvent(press);
      expect(press.defaultPrevented).toBe(false);
    }
    expect(calls).toHaveLength(6);
  });

  it("follows a thumb off the picture, and does not wait for one that never came up", () => {
    const { calls, made } = hands();
    detach = attachTouch(byId("main"), made);
    pointer(byId("world"), "pointerdown", { x: 100, y: 100 });
    pointer(document.body, "pointermove", { x: 140, y: 100 });
    // A second finger is not another thumb; but the first of a new touch says that the last one has gone.
    pointer(byId("world"), "pointerdown", { id: 2, x: 10, y: 10 });
    expect(calls).toEqual(["steer 40,0"]);
    pointer(byId("world"), "pointerdown", {
      first: true,
      id: 3,
      x: 10,
      y: 10,
    });
    pointer(document.body, "pointermove", { id: 3, x: 10, y: 60 });
    pointer(document.body, "pointerup", { id: 3, x: 10, y: 60 });
    expect(calls).toEqual(["steer 40,0", "stop", "steer 0,-50", "stop"]);
  });

  it("starts a run with a tap when none is going", () => {
    const { calls, made } = hands(false);
    const screen = byId<HTMLCanvasElement>("screen");
    detach = attachTouch(byId("main"), made);
    pointer(screen, "pointerdown", { x: 10, y: 10 });
    pointer(screen, "pointerup", { x: 10, y: 10 });
    pointer(screen, "pointerup", { id: 9, x: 10, y: 10 });
    expect(calls).toEqual(["start"]);
    // A swipe is not a tap: turning the carousel once sent the dragon off into the game.
    pointer(screen, "pointerdown", { x: 200, y: 10 });
    pointer(screen, "pointerup", { x: 60, y: 14 });
    expect(calls).toEqual(["start"]);
  });
});
