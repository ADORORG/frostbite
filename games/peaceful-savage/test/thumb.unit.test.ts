// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Hands } from "../src/page/controls.ts";
import {
  attachTouch,
  holdMs,
  runPixels,
  swipePixels,
} from "../src/page/thumb.ts";
import { byId, loadPage, pointer } from "./support/dom.ts";

let running = false;
let choosing = false;
let inMoment = false;
const hands = (): Hands => ({
  act: vi.fn(),
  cards: vi.fn(),
  choose: vi.fn(),
  choosing: () => choosing,
  hug: vi.fn(),
  end: vi.fn(),
  inMoment: () => inMoment,
  jump: vi.fn(),
  pack: vi.fn(),
  pause: vi.fn(),
  practise: vi.fn(),
  running: () => running,
  start: vi.fn(),
  steer: vi.fn(),
  turn: vi.fn(),
  vision: vi.fn(),
});

let detach: (() => void) | null = null;
beforeEach(() => {
  loadPage();
  running = false;
  choosing = false;
  inMoment = false;
  if (!("setPointerCapture" in HTMLElement.prototype))
    Object.assign(HTMLElement.prototype, {
      setPointerCapture: () => undefined,
    });
});
afterEach(() => {
  detach?.();
  detach = null;
  vi.useRealTimers();
});

describe("a finger on the screen", () => {
  const attach = () => {
    const held = hands();
    let clock = 0;
    detach = attachTouch(byId("main"), held, () => clock);
    return {
      held,
      later: (ms: number) => {
        clock += ms;
      },
    };
  };

  it("swipes to turn to who leads and taps to start, and leaves a mouse to the keys", () => {
    const { held } = attach();
    const screen = byId("screen");
    pointer(screen, "pointerdown", { x: 200, y: 100 });
    pointer(screen, "pointerup", { x: 120, y: 104 });
    pointer(screen, "pointerdown", { x: 100, y: 100 });
    pointer(screen, "pointerup", { x: 170, y: 100 });
    expect(held.turn).toHaveBeenNthCalledWith(1, 1);
    expect(held.turn).toHaveBeenNthCalledWith(2, -1);
    pointer(screen, "pointerdown", { x: 100, y: 100 });
    pointer(screen, "pointermove", { x: 104, y: 100 });
    pointer(screen, "pointerup", { x: 104, y: 100 });
    expect(held.start).toHaveBeenCalledOnce();
    pointer(screen, "pointerdown", { x: 100, y: 100 });
    pointer(screen, "pointerup", { x: 100, y: 130 });
    expect(held.start).toHaveBeenCalledOnce();
    expect(held.turn).toHaveBeenCalledTimes(2);
    pointer(screen, "pointerdown", { kind: "mouse" });
    pointer(screen, "pointerup", { kind: "mouse" });
    expect(held.start).toHaveBeenCalledOnce();
  });

  it("in a run, walks where it is dragged, acts on a tap, and breathes in while held still", () => {
    vi.useFakeTimers();
    running = true;
    const { held, later } = attach();
    const screen = byId("screen");
    pointer(screen, "pointerdown", { x: 100, y: 100 });
    pointer(screen, "pointermove", { x: 105, y: 98 });
    expect(held.steer).not.toHaveBeenCalled();
    pointer(screen, "pointermove", { x: 140, y: 60 });
    expect(held.steer).toHaveBeenLastCalledWith({ x: 40, y: 40 }, false);
    // Dragged further, it runs.
    pointer(screen, "pointermove", { x: 100 + runPixels, y: 100 });
    expect(held.steer).toHaveBeenLastCalledWith({ x: runPixels, y: 0 }, true);
    pointer(screen, "pointerup", { x: 140, y: 60 });
    expect(held.steer).toHaveBeenLastCalledWith(null, false);
    pointer(screen, "pointerdown", { id: 2, x: 50, y: 50 });
    pointer(screen, "pointermove", { id: 3, x: 90, y: 90 });
    later(80);
    pointer(screen, "pointerup", { id: 2, x: 50, y: 50 });
    expect(held.act).toHaveBeenNthCalledWith(1, true);
    expect(held.act).toHaveBeenNthCalledWith(2, false);
    pointer(screen, "pointerdown", { x: 50, y: 50 });
    vi.advanceTimersByTime(holdMs + 10);
    expect(held.act).toHaveBeenLastCalledWith(true);
    pointer(screen, "pointermove", { x: 120, y: 50 });
    pointer(screen, "pointerup", { x: 50, y: 50 });
    expect(held.act).toHaveBeenLastCalledWith(false);
    expect(held.act).toHaveBeenCalledTimes(4);
    pointer(screen, "pointerdown", { x: 50, y: 50 });
    later(holdMs + 50);
    pointer(screen, "pointercancel", { x: 50, y: 50 });
    expect(held.act).toHaveBeenCalledTimes(4);
  });

  it("walks whichever canvas of the picture is on top, but not from a button or a panel over it", () => {
    running = true;
    const { held } = attach();
    // In Safari the three-dimensional picture lies above the screen, and takes the finger.
    for (const on of ["world", "screen", "stage"]) {
      pointer(byId(on), "pointerdown", { x: 100, y: 100 });
      pointer(document.body, "pointermove", { x: 130, y: 100 });
      pointer(document.body, "pointerup", { x: 130, y: 100 });
    }
    expect(held.steer).toHaveBeenCalledTimes(6);
    expect(held.steer).toHaveBeenNthCalledWith(1, { x: 30, y: 0 }, false);
    const touch = () =>
      new Event("touchstart", { bubbles: true, cancelable: true });
    const onPicture = touch();
    byId("world").dispatchEvent(onPicture);
    expect(onPicture.defaultPrevented).toBe(true);
    for (const on of ["card-panel", "card-next"]) {
      pointer(byId(on), "pointerdown", { x: 100, y: 100 });
      pointer(byId(on), "pointermove", { x: 130, y: 100 });
      pointer(byId(on), "pointerup", { x: 130, y: 100 });
      const onPanel = touch();
      byId(on).dispatchEvent(onPanel);
      expect(onPanel.defaultPrevented).toBe(false);
    }
    expect(held.steer).toHaveBeenCalledTimes(6);
  });

  it("walks a thumb that rested a while before it was pushed", () => {
    vi.useFakeTimers();
    running = true;
    const { held } = attach();
    const screen = byId("screen");
    pointer(screen, "pointerdown", { x: 100, y: 100 });
    vi.advanceTimersByTime(holdMs + 10);
    expect(held.act).toHaveBeenLastCalledWith(true);
    pointer(screen, "pointermove", { x: 104, y: 100 });
    expect(held.act).toHaveBeenCalledOnce();
    pointer(screen, "pointermove", { x: 140, y: 100 });
    expect(held.act).toHaveBeenLastCalledWith(false);
    expect(held.steer).toHaveBeenLastCalledWith({ x: 40, y: 0 }, false);
    // Taken away by the browser, it only lets go.
    pointer(screen, "pointercancel", { x: 140, y: 100 });
    expect(held.steer).toHaveBeenLastCalledWith(null, false);
    expect(held.act).toHaveBeenCalledTimes(2);
  });

  it("is the act key in a moment, and dragged clear away walks out of it, as the family says it does", () => {
    running = true;
    inMoment = true;
    const { held } = attach();
    const screen = byId("screen");
    pointer(screen, "pointerdown", { x: 100, y: 100 });
    expect(held.act).toHaveBeenLastCalledWith(true);
    // A thumb that slips a little on the beat goes nowhere.
    pointer(screen, "pointermove", { x: 100 + swipePixels - 10, y: 100 });
    expect(held.steer).not.toHaveBeenCalled();
    pointer(screen, "pointermove", { x: 160, y: 100 });
    expect(held.act).toHaveBeenLastCalledWith(false);
    expect(held.steer).toHaveBeenLastCalledWith({ x: 60, y: 0 }, false);
    pointer(screen, "pointerup", { x: 160, y: 100 });
    expect(held.steer).toHaveBeenLastCalledWith(null, false);
    expect(held.act).toHaveBeenCalledTimes(2);
  });

  it("does not wait for a finger that never came up", () => {
    running = true;
    const { held } = attach();
    pointer(byId("world"), "pointerdown", { x: 100, y: 100 });
    pointer(document.body, "pointermove", { x: 140, y: 100 });
    // A second finger is not another thumb; but the first of a new touch says that the last one has gone.
    pointer(byId("world"), "pointerdown", { id: 2, x: 10, y: 10 });
    expect(held.steer).toHaveBeenCalledOnce();
    pointer(byId("world"), "pointerdown", { first: true, id: 3, x: 10, y: 10 });
    expect(held.steer).toHaveBeenLastCalledWith(null, false);
    pointer(document.body, "pointermove", { id: 3, x: 10, y: 60 });
    expect(held.steer).toHaveBeenLastCalledWith({ x: 0, y: -50 }, false);
  });

  it("shows a ring under the thumb, its knob following it, where a faint one waited", () => {
    running = true;
    attach();
    const pad = byId("thumb-pad");
    expect(pad.dataset.hint).toBe("true");
    pointer(byId("world"), "pointerdown", { x: 90, y: 300 });
    expect([pad.dataset.hint, pad.hidden]).toEqual(["false", false]);
    expect([pad.style.left, pad.style.top]).toEqual(["90px", "300px"]);
    pointer(document.body, "pointermove", { x: 90 + runPixels, y: 300 });
    expect(pad.dataset.fast).toBe("true");
    expect(pad.querySelector<HTMLElement>(".thumb-knob")?.style.transform).toBe(
      "translate(44px, 0px)",
    );
    pointer(document.body, "pointerup", { x: 90 + runPixels, y: 300 });
    expect(pad.hidden).toBe(true);
  });

  it("presses the act key the moment a finger lands in a moment, on time for the beat", () => {
    running = true;
    inMoment = true;
    const { held } = attach();
    const screen = byId("screen");
    pointer(screen, "pointerdown");
    expect(held.act).toHaveBeenLastCalledWith(true);
    pointer(screen, "pointerdown", { id: 5 });
    pointer(screen, "pointerup");
    expect(held.act).toHaveBeenLastCalledWith(false);
    expect(held.act).toHaveBeenCalledTimes(2);
  });

  it("has four buttons in the corner: jump (in a moment, act, held), vision, practise and the backpack", () => {
    running = true;
    const { held } = attach();
    const buttons = [...byId("main").querySelectorAll(".touch-buttons button")];
    expect(buttons.map((button) => button.textContent)).toEqual([
      "Jump",
      "Vision",
      "Practise",
      "Pack",
    ]);
    const [act, vision, practise, pack] = buttons;
    if (
      act === undefined ||
      vision === undefined ||
      practise === undefined ||
      pack === undefined
    )
      throw new Error("no buttons");
    pointer(pack, "pointerdown");
    pointer(pack, "pointerup");
    expect(held.pack).toHaveBeenCalledOnce();
    pointer(act, "pointerdown");
    pointer(act, "pointerup");
    expect(held.jump).toHaveBeenCalledOnce();
    inMoment = true;
    pointer(act, "pointerdown");
    pointer(act, "pointerup");
    inMoment = false;
    pointer(vision, "pointerdown");
    pointer(vision, "pointerup");
    pointer(practise, "pointerdown");
    pointer(practise, "pointerup");
    expect(held.act).toHaveBeenNthCalledWith(1, true);
    expect(held.act).toHaveBeenNthCalledWith(2, false);
    expect(held.vision).toHaveBeenCalledOnce();
    expect(held.practise).toHaveBeenCalledWith(-1);
    detach?.();
    detach = null;
    expect(byId("main").querySelectorAll(".touch-buttons")).toHaveLength(0);
  });
});
